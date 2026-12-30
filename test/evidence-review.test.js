import test from 'node:test';
import assert from 'node:assert/strict';
import { Ledger, loadOrCreateKey } from '../src/receipts.js';
import { reviewEvidence } from '../src/evidence-review.js';
import { scoreAgent } from '../src/score.js';
import { Bureau } from '../src/bureau.js';
import { createServer } from '../server.js';

const slip = { holder: 'synthetic-tester', scope: 'acb54:receipt:write' };
const job = { work_order: 'demo-1', work_version: 'v1', agent: {id: 'a', operator: 'A'},
  acceptor: {id: 'b', operator: 'B'}, outcome: 'accepted', on_time: true };
const make = () => new Ledger(loadOrCreateKey());

test('empty history abstains; no score or authority grant', async () => {
  const l=make(); const r=await reviewEvidence('a',l.entries,l.key.publicKeyRaw);
  assert.equal(r.integrity,'bureau-signature-valid');
  assert.equal(r.evidence.current,0);
  assert.equal(r.prediction.status,'abstain');
  assert.equal(r.authority,'none'); assert.equal(r.score_effect,'none');
});
test('model read is not independent attestation; review leaves score and ledger unchanged', async () => {
  const l=make(); l.issue(job,slip,{extracted_by:{provider:'nebius-token-factory'}});
  const before=JSON.stringify(l.entries);
  const score=()=>scoreAgent('a',l.entries,id=>l.status(id)).score;
  const s=score(); const r=await reviewEvidence('a',l.entries,l.key.publicKeyRaw);
  assert.equal(r.evidence.sources.model_read,1); assert.equal(r.evidence.independently_attested,0);
  assert.equal(r.prediction.status,'abstain'); assert.equal(score(),s); assert.equal(JSON.stringify(l.entries),before);
});
test('tampered receipt and wrong key fail closed', async () => {
  const l=make(); l.issue(job,slip);
  assert.equal((await reviewEvidence('a',l.entries,make().key.publicKeyRaw)).integrity,'invalid');
  const bad=structuredClone(l.entries); bad[0].body.outcome='rejected';
  assert.equal((await reviewEvidence('a',bad,l.key.publicKeyRaw)).integrity,'invalid');
});
test('supersession counts current source only and isolates agents', async () => {
  const l=make(); const old=l.issue(job,slip,{extracted_by:{provider:'manual'}}).entry;
  l.supersede(old.body.id,{outcome:'rejected'},'correction',slip,{extracted_by:{provider:'offline-fixture'}});
  const r=await reviewEvidence('a',l.entries,l.key.publicKeyRaw);
  assert.equal(r.evidence.current,1); assert.equal(r.evidence.sources.fixture,1);
  assert.equal(r.evidence.sources.manual,0);
  assert.equal((await reviewEvidence('other',l.entries,l.key.publicKeyRaw)).evidence.current,0);
});
test('read-only endpoint abstains without any model calls', async t => {
  const b=new Bureau(); const s=createServer({bureau:b});
  await new Promise(r=>s.listen(0,'127.0.0.1',r)); t.after(()=>s.close());
  const base='http://127.0.0.1:'+s.address().port;
  const r=await fetch(base+'/api/passport/a/evidence-review');
  assert.equal(r.status,200); assert.equal((await r.json()).prediction.status,'abstain');
  assert.equal(b.tf.calls,0);
  assert.equal((await fetch(base+'/api/passport/a/evidence-review',{method:'POST'})).status,404);
});
test('oversized ledger abstains rather than attempting unbounded verification', async () => {
  const r=await reviewEvidence('a',Array(1001).fill({}),make().key.publicKeyRaw);
  assert.equal(r.integrity,'not-checked'); assert.equal(r.prediction.status,'abstain');
});

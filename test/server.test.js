import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../server.js';
import { Bureau } from '../src/bureau.js';
import { TokenFactory } from '../src/tokenfactory.js';
import { loadSamples, sampleDataUrl } from '../scripts/samples.js';
import { verifyLedger, importPublicKey } from '../src/verify-core.js';

test('end to end in offline mode: read, issue, retry, correct, compare, verify', async (t) => {
  const bureau = new Bureau({ tokenFactory: new TokenFactory(), samples: loadSamples() });
  const srv = createServer({ bureau }).listen(0);
  t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const post = (p, b) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(async (r) => ({ status: r.status, body: await r.json() }));
  const get = (p) => fetch(base + p).then((r) => r.json());
  const slip = (await post('/api/demo-slip', {holder:'judge'})).body;

  const read = await post('/api/evidence/read', { image: sampleDataUrl('job-01-accepted.png') });
  assert.equal(read.status, 200);
  assert.equal(read.body.proposal.acceptor.operator, 'Harbor Ops');
  assert.equal(read.body.evidence.extracted_by.provider, 'offline-fixture');

  assert.equal((await post('/api/receipts', { fields: read.body.proposal })).status, 403, 'no slip, no entry');
  const forged = await post('/api/receipts', { fields: read.body.proposal, slip, evidence: { sha256: 'f'.repeat(64), extracted_by: { provider: 'nebius-token-factory' } } });
  assert.equal(forged.body.entry.body.evidence.extracted_by.provider, 'manual', 'clients cannot claim a model read');

  const read3 = await post('/api/evidence/read', { image: sampleDataUrl('job-03-rejected.png') });
  const issued = await post('/api/receipts', { fields: read3.body.proposal, slip, evidence: read3.body.evidence });
  assert.equal(issued.status, 201);
  assert.equal(issued.body.entry.body.evidence.extracted_by.provider, 'offline-fixture');
  const again = await post('/api/receipts', { fields: read3.body.proposal, slip, evidence: read3.body.evidence });
  assert.equal(again.status, 200);
  assert.equal(again.body.retried, true);

  const before = (await get('/api/passport/scribe-07')).score;
  const id = issued.body.entry.body.id;
  const draft = await post(`/api/receipts/${id}/draft-correction`, { fields: { outcome: 'accepted', work_version: 'v2 · sha c0ffee' } });
  assert.ok(draft.body.changed_fields.includes('outcome'));
  const fix = await post(`/api/receipts/${id}/supersede`, { fields: { outcome: 'accepted', work_version: 'v2 · sha c0ffee' }, reason: draft.body.summary, slip });
  assert.equal(fix.status, 201);
  const after = await get('/api/passport/scribe-07');
  assert.ok(after.score > before);
  assert.equal(after.inputs.superseded, 1);

  const card = await post('/api/scorecards/read', { image: sampleDataUrl('scorecard-gridmarket.png') });
  assert.equal(card.body.normalized_1000, 870);
  assert.equal(card.body.status, 'reported, unverified');
  assert.equal((await get('/api/passport/scribe-07')).reported.length, 1);

  const ledger = await get('/api/ledger');
  const v = await verifyLedger(ledger.entries, await importPublicKey(ledger.key.public_key_raw_b64u));
  assert.equal(v.ok, true);
  assert.equal(v.status[id].state, 'superseded');

  assert.equal((await fetch(base + '/lib/receipts.js')).status, 404, 'only the verifier modules are served from src');
  assert.equal((await fetch(base + '/lib/verify-core.js')).status, 200);
});

test('the 3D world is served with its model and no inline styles', async (t) => {
  const bureau = new Bureau({ tokenFactory: new TokenFactory(), samples: loadSamples() });
  const srv = createServer({ bureau }).listen(0);
  t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;
  const page = await fetch(base + '/world/');
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.ok(html.includes('boot.js') && !/<style|style=/.test(html), 'world page keeps the CSP: no inline styles');
  assert.ok(!/<script>/.test(html), 'world page keeps the CSP: no inline scripts');
  assert.ok(/\[hidden\]\{display:none!important\}/.test(await (await fetch(base + '/world/world.css')).text()), 'hidden panels never cover the page');
  assert.ok(/id="boot"[\s\S]*Agent Credit Bureau/.test(html), 'plain-HTML start screen shows before any script runs');
  for (const f of ['boot.js', 'world.js', 'world.css', 'three-bundle.js']) assert.equal((await fetch(base + '/world/' + f)).status, 200, f);
  assert.ok((await (await fetch(base + '/world/boot.js')).text()).includes('world.js'), 'boot.js loads the world');
  const glb = await fetch(base + '/world/ual-human.glb');
  assert.equal(glb.status, 200);
  assert.equal(glb.headers.get('content-type'), 'model/gltf-binary');
  assert.equal(Buffer.from(await glb.arrayBuffer()).subarray(0, 4).toString(), 'glTF');
});

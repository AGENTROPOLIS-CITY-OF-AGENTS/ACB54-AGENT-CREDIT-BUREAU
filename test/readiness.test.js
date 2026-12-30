import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import { Ledger, loadOrCreateKey } from '../src/receipts.js';
import {scoreAgent} from '../src/score.js';
import {DemoGate} from '../src/demo-gate.js';
import {qualifyLabor,qualifyDnbFixture,qualifyTag54} from '../src/evidence-adapters.js';
import {canonical} from '../src/canonical.js';
import {Bureau} from '../src/bureau.js';
import {createServer} from '../server.js';
const slip={holder:'test',scope:'acb54:receipt:write'};
const job=(n,extra={})=>({work_order:'wo-'+n,work_version:'v1',agent:{id:'a',operator:'A'},
  acceptor:{id:'b'+n,operator:'B'+n},outcome:'accepted',on_time:true,...extra});
const make=()=>new Ledger(loadOrCreateKey());
const score=l=>scoreAgent('a',l.entries,id=>l.status(id));
test('40 rejected late or on-time jobs cannot inflate demo-v2; legacy counterexample retained',()=>{
  const l=make();
  for(let i=0;i<40;i++)l.issue(job(i,{outcome:'rejected',on_time:false}),slip);
  assert.equal(score(l).score,300);assert.equal(score(l).legacy_v1_score,395);
  for(let i=40;i<80;i++)l.issue(job(i,{outcome:'rejected',on_time:true}),slip);
  assert.equal(score(l).score,300);assert.equal(score(l).underwriting_score,null);
});
test('unique rejected jobs never increase demo-v2 score over many histories',()=>{
  for(const n of [1,3,8,20,60]){
    const l=make();for(let i=0;i<n;i++)l.issue(job(i,{on_time:i%2===0}),slip);
    let before=score(l).score;
    for(let i=n;i<n+12;i++){l.issue(job(i,{outcome:'rejected',on_time:i%2===0}),slip);
      const after=score(l).score;assert.ok(after<=before);before=after;}
  }
});
test('duplicate work-order versions and changed acceptors must use corrections',()=>{
  const l=make();const first=l.issue(job(1),slip);
  assert.equal(l.issue(job(1,{work_version:'v2'}),slip).status,409);
  assert.equal(l.issue(job(1,{acceptor:{id:'other',operator:'Else'}}),slip).status,409);
  assert.equal(l.supersede(first.entry.body.id,{agent:{id:'evil',operator:'other'}},'change party',slip).status,400);
  assert.equal(l.entries.length,1);
});
test('same claimed owner normalization and invalid values fail closed',()=>{
  const l=make();l.issue(job(1,{acceptor:{id:'b',operator:'  Ａ  '}}),slip);
  assert.equal(score(l).score,300);
  assert.equal(l.issue(job(2,{on_time:'yes'}),slip).status,400);
  assert.equal(l.issue(job(3,{work_order:9}),slip).status,400);
  assert.equal(l.issue(job(4,{terms:{amount:Infinity}}),slip).status,400);
});
test('demo gate rejects invented, wrong holder/scope, expired and tampered tokens',()=>{
  let now=0;const g=new DemoGate({now:()=>now,ttl:100,max:1});
  assert.equal(g.validate(slip),null);const t=g.issue('test');
  assert.deepEqual(g.validate(t),slip);assert.equal(g.issue('second'),null);
  assert.equal(g.validate({...t,holder:'other'}),null);assert.equal(g.validate({...t,scope:'wallet:spend'}),null);
  assert.equal(g.validate({...t,token:'x'.repeat(43)}),null);
  now=100;assert.equal(g.validate(t),null);assert.ok(g.issue('second'));
});
test('HTTP receipt endpoint rejects invented slips and strips actual token from receipt',async t=>{
  const b=new Bureau(),server=createServer({bureau:b});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
  const root='http://127.0.0.1:'+server.address().port;
  const post=(path,body)=>fetch(root+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  assert.equal((await post('/api/receipts',{fields:job(1),slip})).status,403);
  const tok=await (await post('/api/demo-slip',{holder:'test'})).json();
  const r=await post('/api/receipts',{fields:job(1),slip:tok});assert.equal(r.status,201);
  assert.ok(!(await r.text()).includes(tok.token));assert.equal(b.tf.calls,0);
});
function labor(){
  const roles=['supplier','acceptor','reconciler'];const registry=new Map(),keys=new Map();
  for(const r of roles){const k=generateKeyPairSync('ed25519');keys.set(r,k.privateKey);
    registry.set(r,{role:r,public_key:k.publicKey.export({type:'spki',format:'pem'})});}
  const body={version:1,domain:'ACB54:LABOR54:synthetic:v1',synthetic:true,event_id:'evt-1',
    work_order:'wo-1',work_version:'v1',agent_id:'a',supplier_operator:'supplier',acceptor_operator:'acceptor',
    reconciler_operator:'reconciler',evidence_sha256:'f'.repeat(64),delivered:true,accepted:true,
    settled:true,reconciled:true,amount_minor:0,issued_at:1000,expires_at:2000};
  const envelope={body,signatures:roles.map(role=>({role,operator:role,signature:sign(null,Buffer.from(canonical(body)),keys.get(role)).toString('base64url')}))};
  return{envelope,registry,now:1500,seen:new Set()};
}
test('LABOR54 fixture requires three distinct trusted signatures and fails closed on replay',()=>{
  const f=labor();const r=qualifyLabor(f.envelope,f);
  assert.equal(r.status,'SYNTHETIC_VERIFIED');assert.equal(r.score_effect,'none');
  assert.equal(r.independently_attested_economic_activity,false);assert.equal(qualifyLabor(f.envelope,f).status,'blocked');
});
test('LABOR54 rejects modified, untrusted, expired, non-synthetic or unsettled evidence',()=>{
  for(const alter of [
    f=>f.envelope.body.work_version='v2', f=>f.registry.delete('acceptor'), f=>f.now=2000,
    f=>f.envelope.body.synthetic=false, f=>f.envelope.body.settled=false,
    f=>f.envelope.signatures.pop(),f=>f.registry.set('acceptor',f.registry.get('supplier'))
  ]){const f=labor();alter(f);assert.equal(qualifyLabor(f.envelope,f).status,'blocked');}
});
test('D&B fixture only, TAG54 unresolved, nothing supplies identity or score',()=>{
  const sample={synthetic:true,source:'DNB_MCP_FIXTURE',business_ref:'DEMO-BIZ-1',business_name:'Fictional Example',resolution:'resolved'};
  const r=qualifyDnbFixture(sample);
  assert.equal(r.status,'SYNTHETIC_VERIFIED');assert.equal(r.details.identity_binding,'not-established');
  assert.equal(r.score_effect,'none');assert.equal(qualifyDnbFixture({...sample,synthetic:false}).status,'blocked');
  assert.equal(qualifyTag54().status,'blocked');
});
test('client assertion is never labelled as independently confirmed human evidence',()=>{
  const b=new Bureau();const r=b.issue(job(1),slip,null);
  assert.equal(r.entry.body.evidence.confirmed_by_human,false);
  assert.equal(r.entry.body.evidence.confirmation_status,'client_asserted');
});

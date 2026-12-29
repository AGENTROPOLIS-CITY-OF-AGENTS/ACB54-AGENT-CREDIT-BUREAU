import test from 'node:test';
import assert from 'node:assert/strict';
import { Ledger, loadOrCreateKey } from '../src/receipts.js';
import { verifyLedger, verifyReceipt, importPublicKey } from '../src/verify-core.js';
import { scoreAgent } from '../src/score.js';

const slip = { holder: 'tester', scope: 'acb54:receipt:write' };
const job = (n, over = {}) => ({
  work_order: `WO-${n}`, work_version: 'v1',
  agent: { id: 'a1', operator: 'Op A' }, acceptor: { id: 'b1', operator: `Op B${n % 3}` },
  outcome: 'accepted', on_time: true, ...over,
});

test('default deny: no slip, no receipt', () => {
  const l = new Ledger(loadOrCreateKey());
  assert.equal(l.issue(job(1), null).status, 403);
  assert.equal(l.issue(job(1), { holder: 'x', scope: 'wallet:spend' }).status, 403);
  assert.equal(l.entries.length, 0);
});

test('one receipt, one count: a retry returns the original', () => {
  const l = new Ledger(loadOrCreateKey());
  const a = l.issue(job(1), slip);
  const b = l.issue(job(1), slip);
  assert.equal(a.status, 201);
  assert.equal(b.retried, true);
  assert.equal(b.entry.body.id, a.entry.body.id);
  assert.equal(l.entries.length, 1);
});

test('outside verification passes, and catches edits, reorders and forged keys', async () => {
  const key = loadOrCreateKey();
  const l = new Ledger(key);
  for (let i = 0; i < 4; i++) l.issue(job(i), slip);
  const pub = await importPublicKey(key.publicKeyRaw);
  assert.equal((await verifyLedger(l.entries, pub)).ok, true);

  const edited = structuredClone(l.entries);
  edited[1].body.outcome = 'rejected';
  const r = await verifyLedger(edited, pub);
  assert.equal(r.ok, false);
  assert.match(r.results[1].problems.join(' '), /hash does not match/);

  const reordered = [l.entries[0], l.entries[2], l.entries[1], l.entries[3]];
  assert.equal((await verifyLedger(reordered, pub)).ok, false);

  const other = await importPublicKey(loadOrCreateKey().publicKeyRaw);
  assert.equal((await verifyReceipt(l.entries[0], other)).ok, false);
});

test('superseded, never rewritten: the original bytes stay and the score follows the chain', async () => {
  const key = loadOrCreateKey();
  const l = new Ledger(key);
  const orig = l.issue(job(1, { outcome: 'rejected', on_time: false }), slip).entry;
  const before = JSON.stringify(orig);
  const s1 = scoreAgent('a1', l.entries, (id) => l.status(id));

  const fix = l.supersede(orig.body.id, { outcome: 'accepted', on_time: true, work_order: 'WO-OTHER' }, 'Acceptor reviewed the wrong version', slip);
  assert.equal(fix.status, 201);
  assert.equal(fix.entry.body.supersedes, orig.body.id);
  assert.equal(fix.entry.body.work_order, 'WO-1', 'a correction cannot move to another work order');
  assert.equal(JSON.stringify(l.find(orig.body.id)), before);
  assert.deepEqual(l.status(orig.body.id), { state: 'superseded', by: fix.entry.body.id });

  const s2 = scoreAgent('a1', l.entries, (id) => l.status(id));
  assert.equal(s2.inputs.counted, 1);
  assert.equal(s2.inputs.superseded, 1);
  assert.ok(s2.score > s1.score);

  assert.equal(l.supersede(orig.body.id, {}, 'again please', slip).status, 409);
  assert.equal(l.issue(job(1, { outcome: 'rejected', on_time: false }), slip).retried, true, 'retrying the original job does not add a count');

  const v = await verifyLedger(l.entries, await importPublicKey(key.publicKeyRaw));
  assert.equal(v.ok, true);
  assert.equal(v.status[orig.body.id].state, 'superseded');
});

test('same-owner jobs are recorded with zero weight', () => {
  const l = new Ledger(loadOrCreateKey());
  for (let i = 0; i < 10; i++) l.issue(job(i, { acceptor: { id: 'self', operator: 'op a' } }), slip);
  const s = scoreAgent('a1', l.entries, (id) => l.status(id));
  assert.equal(s.inputs.counted, 0);
  assert.equal(s.inputs.same_owner_weight_zero, 10);
  assert.equal(s.score, 300);
});

test('score grows with depth and stays within 300 to 1000', () => {
  const l = new Ledger(loadOrCreateKey());
  let last = 300;
  for (let i = 0; i < 60; i++) {
    l.issue(job(i, { acceptor: { id: `b${i}`, operator: `Op ${i % 9}` } }), slip);
    const s = scoreAgent('a1', l.entries, (id) => l.status(id)).score;
    assert.ok(s >= last && s <= 1000);
    last = s;
  }
  assert.ok(last > 850);
});

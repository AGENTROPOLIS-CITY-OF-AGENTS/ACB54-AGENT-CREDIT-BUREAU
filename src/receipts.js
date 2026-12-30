// ACB54 receipts: signed, hash-chained, append-only.
//
// Rules the Evidence Vault and Disputes buildings describe, made executable:
//  - Permission slip first, receipt last. No checked slip, no receipt.
//  - One receipt, one count. A retried job returns the original receipt.
//  - Superseded, never rewritten. A correction is a new receipt that points
//    back at the original. The original's bytes never change.
import crypto from 'node:crypto';
import { canonical } from './canonical.js';
import { normalizeIdentity } from './score.js';

export const RECEIPT_VERSION = 1;
export const GENESIS = '0'.repeat(64);

export const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const b64u = (buf) => Buffer.from(buf).toString('base64url');

export function loadOrCreateKey(pem) {
  const privateKey = pem
    ? crypto.createPrivateKey(pem)
    : crypto.generateKeyPairSync('ed25519').privateKey;
  const publicKey = crypto.createPublicKey(privateKey);
  const raw = Buffer.from(publicKey.export({ format: 'jwk' }).x, 'base64url');
  return {
    privateKey,
    publicKey,
    publicKeyRaw: b64u(raw),
    keyId: 'acb54-' + sha256(raw).slice(0, 16),
    pem: privateKey.export({ format: 'pem', type: 'pkcs8' }).toString(),
  };
}

export function idempotencyKey({ work_order, work_version, agent, acceptor }) {
  return sha256(canonical({ work_order, work_version, agent: agent?.id, acceptor: acceptor?.id }));
}

const REQUIRED = ['work_order', 'work_version', 'agent', 'acceptor', 'outcome'];

export function validateFields(f) {
  const errors = [];
  if (!f || typeof f !== 'object' || Array.isArray(f)) return ['fields must be an object'];
  for (const k of ['work_order','work_version']) if (typeof f[k] !== 'string' || !f[k].trim() || f[k].length > 200) errors.push(k+' must be a nonempty bounded string');
  for (const p of ['agent','acceptor']) for (const k of ['id','operator']) {
    if (typeof f[p]?.[k] !== 'string' || !f[p][k].trim() || f[p][k].length > 200) errors.push(p+'.'+k+' must be a nonempty bounded string');
  }
  if (!['accepted','rejected'].includes(f.outcome)) errors.push('outcome must be accepted or rejected');
  if (typeof f.on_time !== 'boolean') errors.push('on_time must be boolean');
  if (f.terms?.amount !== undefined && (typeof f.terms.amount !== 'number' || !Number.isFinite(f.terms.amount) || f.terms.amount < 0)) errors.push('amount must be finite and nonnegative');
  if (f.terms?.paid !== undefined && typeof f.terms.paid !== 'boolean') errors.push('paid must be boolean');
  return errors;
}

export function checkSlip(slip) {
  // ENTITY54 gate, default deny. The demo slip grants one scope only:
  // writing a receipt to the public ledger. It grants no money, wallet or
  // lending authority, and the receipt records exactly what was checked.
  if (!slip || slip.scope !== 'acb54:receipt:write' || !slip.holder) {
    return { ok: false, reason: 'DEFAULT DENY: permission slip missing or out of scope' };
  }
  return {
    ok: true,
    slip: { id: 'SLIP-' + sha256(canonical(slip)).slice(0, 12), holder: String(slip.holder).slice(0, 80), scope: slip.scope, authority: 'none', charged: 0 },
  };
}

export class Ledger {
  constructor(key, entries = []) {
    this.key = key;
    this.entries = entries; // [{ body, hash, sig }]
  }

  get head() {
    return this.entries.length ? this.entries[this.entries.length - 1].hash : GENESIS;
  }

  find(id) {
    return this.entries.find((e) => e.body.id === id) || null;
  }

  supersededBy(id) {
    return this.entries.find((e) => e.body.supersedes === id) || null;
  }

  status(id) {
    const next = this.supersededBy(id);
    return next ? { state: 'superseded', by: next.body.id } : { state: 'current' };
  }

  /** Issue an acceptance receipt. Retry of the same job returns the original. */
  issue(fields, slipInput, evidence, now = new Date()) {
    const gate = checkSlip(slipInput);
    if (!gate.ok) return { ok: false, status: 403, error: gate.reason };
    const errors = validateFields(fields);
    if (errors.length) return { ok: false, status: 400, error: errors.join('; ') };

    const idem = idempotencyKey(fields);
    const existing = this.entries.find((e) => e.body.idempotency_key === idem && !e.body.supersedes);
    if (existing) return { ok: true, status: 200, retried: true, entry: existing };
    const conflict = this.entries.find(e => !e.body.supersedes &&
      normalizeIdentity(e.body.work_order) === normalizeIdentity(fields.work_order) &&
      normalizeIdentity(e.body.agent.id) === normalizeIdentity(fields.agent.id));
    if (conflict) return { ok:false, status:409, error:'work order already recorded; use correction, not a new receipt' };

    return { ok: true, status: 201, retried: false, entry: this.#append(this.#body('acceptance', fields, gate.slip, evidence, idem, null, null, now)) };
  }

  /** Correct a receipt by superseding it. The original stays readable. */
  supersede(originalId, fields, reason, slipInput, evidence, now = new Date()) {
    const gate = checkSlip(slipInput);
    if (!gate.ok) return { ok: false, status: 403, error: gate.reason };
    const original = this.find(originalId);
    if (!original) return { ok: false, status: 404, error: 'no such receipt' };
    const already = this.supersededBy(originalId);
    if (already) return { ok: false, status: 409, error: `already superseded by ${already.body.id}; correct the current end of the chain` };
    if (!reason || String(reason).trim().length < 4) return { ok: false, status: 400, error: 'a supersession needs a reason' };
    const merged = { ...pick(original.body), ...fields };
    // The job stays the same job: a correction cannot move the score onto another work order.
    merged.work_order = original.body.work_order;
    for (const p of ['agent','acceptor']) {
      if (canonical(merged[p]) !== canonical(original.body[p])) return { ok:false, status:400, error:'correction cannot reassign parties' };
    }
    const errors = validateFields(merged);
    if (errors.length) return { ok: false, status: 400, error: errors.join('; ') };
    const body = this.#body('supersession', merged, gate.slip, evidence, original.body.idempotency_key, originalId, String(reason).slice(0, 500), now);
    return { ok: true, status: 201, entry: this.#append(body) };
  }

  #body(kind, f, slip, evidence, idem, supersedes, reason, now) {
    const body = {
      v: RECEIPT_VERSION,
      kind,
      work_order: String(f.work_order),
      work_version: String(f.work_version),
      agent: { id: String(f.agent.id), operator: String(f.agent.operator) },
      acceptor: { id: String(f.acceptor.id), operator: String(f.acceptor.operator) },
      different_owners: normalizeIdentity(f.agent.operator) !== normalizeIdentity(f.acceptor.operator) && normalizeIdentity(f.agent.id) !== normalizeIdentity(f.acceptor.id),
      outcome: f.outcome,
      on_time: f.on_time === true,
      terms: { paid: Boolean(f.terms?.paid), amount: Number(f.terms?.amount || 0), currency: f.terms?.currency || null },
      slip,
      evidence: evidence || { sha256: null, extracted_by: { provider: 'manual' } },
      idempotency_key: idem,
      supersedes,
      reason,
      prev: this.head,
      seq: this.entries.length,
      issued_at: now.toISOString(),
      key_id: this.key.keyId,
    };
    body.id = 'RCPT-54-' + sha256(canonical(body)).slice(0, 12).toUpperCase();
    return body;
  }

  #append(body) {
    const bytes = canonical(body);
    const entry = {
      body,
      hash: sha256(bytes),
      sig: crypto.sign(null, Buffer.from(bytes), this.key.privateKey).toString('base64url'),
    };
    this.entries.push(entry);
    return entry;
  }
}

function pick(b) {
  return { work_order: b.work_order, work_version: b.work_version, agent: b.agent, acceptor: b.acceptor, outcome: b.outcome, on_time: b.on_time, terms: b.terms };
}

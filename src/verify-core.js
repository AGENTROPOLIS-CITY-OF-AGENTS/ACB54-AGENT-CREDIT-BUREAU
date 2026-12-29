// Outside verification. Runs unchanged in a browser (WebCrypto) and in Node 20+.
// Needs nothing from the platform except the public key and the receipts:
// no account, no API, no trust in the bureau's database.
import { canonical } from './canonical.js';

const GENESIS = '0'.repeat(64);
const subtle = globalThis.crypto.subtle;
const enc = new TextEncoder();

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const fromB64u = (s) => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};

export async function sha256Hex(str) {
  return hex(await subtle.digest('SHA-256', enc.encode(str)));
}

export async function importPublicKey(rawB64u) {
  return subtle.importKey('raw', fromB64u(rawB64u), { name: 'Ed25519' }, false, ['verify']);
}

/** Check one receipt on its own: id, hash, signature. */
export async function verifyReceipt(entry, publicKey) {
  const problems = [];
  const { body, hash, sig } = entry || {};
  if (!body || !hash || !sig) return { ok: false, problems: ['not a receipt: needs body, hash and sig'] };
  const bytes = canonical(body);
  if ((await sha256Hex(bytes)) !== hash) problems.push('hash does not match the receipt body');
  const { id, ...rest } = body;
  const expectId = 'RCPT-54-' + (await sha256Hex(canonical(rest))).slice(0, 12).toUpperCase();
  if (id !== expectId) problems.push('receipt id does not match its contents');
  let sigOk = false;
  try {
    sigOk = await subtle.verify({ name: 'Ed25519' }, publicKey, fromB64u(sig), enc.encode(bytes));
  } catch {
    sigOk = false;
  }
  if (!sigOk) problems.push('signature does not verify against the ACB54 public key');
  return { ok: problems.length === 0, problems };
}

/** Check the whole ledger: every receipt, the hash chain, and supersession links. */
export async function verifyLedger(entries, publicKey) {
  const results = [];
  let prev = GENESIS;
  const seen = new Map();
  const supersededBy = new Map();
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const r = await verifyReceipt(e, publicKey);
    if (e.body?.prev !== prev) r.problems.push(`chain break at seq ${i}: prev does not match the receipt before it`);
    if (e.body?.seq !== i) r.problems.push(`sequence gap at ${i}`);
    if (e.body?.supersedes) {
      if (!seen.has(e.body.supersedes)) r.problems.push('supersedes a receipt that is not earlier in the ledger');
      else if (supersededBy.has(e.body.supersedes)) r.problems.push('a receipt was superseded twice');
      else supersededBy.set(e.body.supersedes, e.body.id);
    }
    r.ok = r.problems.length === 0;
    results.push({ id: e.body?.id, ...r });
    seen.set(e.body?.id, i);
    prev = e.hash;
  }
  return {
    ok: results.every((r) => r.ok),
    count: entries.length,
    head: prev,
    results,
    status: Object.fromEntries(entries.map((e) => [e.body.id, supersededBy.has(e.body.id) ? { state: 'superseded', by: supersededBy.get(e.body.id) } : { state: 'current' }])),
  };
}

// Read-only evidence quality review. Neither cryptographic validity nor model
// provenance demonstrates that an economic event actually occurred.
import { importPublicKey, verifyLedger } from './verify-core.js';

export async function reviewEvidence(agentId, entries, publicKeyRaw) {
  const base = { agent: agentId, authority: 'none', score_effect: 'none',
    prediction: { status: 'abstain', reason: 'No independently attested, calibrated longitudinal dataset.' } };
  // Bound work; snapshot the append-only array before asynchronous verification.
  if (!Array.isArray(entries) || entries.length > 1000) {
    return { ...base, integrity: 'not-checked', evidence: null };
  }
  entries = entries.slice();
  let verified;
  try {
    verified = await verifyLedger(entries, await importPublicKey(publicKeyRaw));
  } catch {
    return { ...base, integrity: 'invalid', evidence: null };
  }
  if (!verified.ok) return { ...base, integrity: 'invalid', evidence: null };
  const current = entries.map(e => e.body).filter(b =>
    b.agent.id === agentId && verified.status[b.id]?.state === 'current');
  const sources = { manual: 0, fixture: 0, model_read: 0, other: 0 };
  for (const b of current) {
    const p = b.evidence?.extracted_by?.provider;
    sources[p === 'manual' ? 'manual' : p === 'offline-fixture' ? 'fixture' :
      p === 'nebius-token-factory' ? 'model_read' : 'other']++;
  }
  return { ...base, integrity: 'bureau-signature-valid', evidence: {
    current: current.length, sources,
    independently_attested: 0,
    limitation: 'Bureau signatures authenticate receipt bytes, not claimant identity, acceptance, payment or independent economic activity.'
  } };
}

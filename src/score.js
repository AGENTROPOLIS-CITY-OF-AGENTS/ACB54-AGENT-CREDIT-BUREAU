// ACB54 score: plain, published math over verified receipts.
//
// No model sets this number. Nemotron reads evidence and explains results;
// the score below is a pure function of the current ends of receipt chains,
// so anyone holding the ledger can recompute it.
//
//   counted   = current receipts for the agent where agent and acceptor have
//               different operators (same-owner jobs are kept, weighted 0)
//   p         = (accepted + 2) / (counted + 4)          Beta(2,2) prior
//   t         = (on_time + 1) / (counted + 2)           Beta(1,1) prior
//   depth     = 1 - exp(-counted / 8)                    evidence depth
//   breadth   = 1 - exp(-distinct_acceptor_operators / 3)
//   score     = round(300 + 700 * depth * (0.7*p + 0.2*t + 0.1*breadth))
//
// 300 is "no evidence yet". 1000 needs a long, broad, clean record.
export const SCORE_FLOOR = 300;
export const SCORE_SPAN = 700;

export function scoreAgent(agentId, entries, statusOf) {
  const mine = entries.filter((e) => e.body.agent.id === agentId);
  const current = mine.filter((e) => statusOf(e.body.id).state === 'current');
  const counted = current.filter((e) => e.body.different_owners);
  const sameOwner = current.filter((e) => !e.body.different_owners);
  const n = counted.length;
  const accepted = counted.filter((e) => e.body.outcome === 'accepted').length;
  const onTime = counted.filter((e) => e.body.on_time).length;
  const acceptorOps = new Set(counted.map((e) => e.body.acceptor.operator.toLowerCase()));

  const p = (accepted + 2) / (n + 4);
  const t = (onTime + 1) / (n + 2);
  const depth = 1 - Math.exp(-n / 8);
  const breadth = 1 - Math.exp(-acceptorOps.size / 3);
  const score = Math.round(SCORE_FLOOR + SCORE_SPAN * depth * (0.7 * p + 0.2 * t + 0.1 * breadth));

  return {
    agent: agentId,
    operator: mine[0]?.body.agent.operator ?? null,
    score,
    scale: 1000,
    inputs: {
      receipts_total: mine.length,
      current: current.length,
      superseded: mine.length - current.length,
      counted: n,
      same_owner_weight_zero: sameOwner.length,
      accepted,
      on_time: onTime,
      distinct_acceptor_operators: acceptorOps.size,
    },
    factors: { p: round(p), t: round(t), depth: round(depth), breadth: round(breadth) },
    counted_receipts: counted.map((e) => e.body.id),
    formula: 'round(300 + 700 * depth * (0.7*p + 0.2*t + 0.1*breadth))',
  };
}

/** Marketplace scores are reported, not verified. They sit beside the ACB54 score, never inside it. */
export function normalizeReported(r) {
  const max = Number(r.scale_max) || 100;
  const v = Number(r.score);
  if (!Number.isFinite(v) || max <= 0) return null;
  return Math.max(0, Math.min(1000, Math.round((v / max) * 1000)));
}

const round = (x) => Math.round(x * 1000) / 1000;

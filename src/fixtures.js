// Offline mode, used only when no Token Factory key is set (tests, local dev).
// Every result is labelled provider "offline-fixture" all the way into the
// receipt, so a fixture can never pass for a model reading.
const META = { provider: 'offline-fixture', model: 'none', request_id: null, usage: null };

const field = (text, label) => {
  const m = text.match(new RegExp(label + '\\s*[:=]\\s*([^\\n]+)', 'i'));
  return m ? m[1].trim() : '';
};

export function offlineEvidence({ text = '', imageSha = null, samples = {} }) {
  if (imageSha && samples[imageSha]) return { data: samples[imageSha].evidence, meta: META };
  const agent = field(text, 'agent');
  const acceptor = field(text, 'accepted by') || field(text, 'acceptor');
  const opOf = (s) => (s.match(/\(([^)]+)\)/) || [])[1] || '';
  const idOf = (s) => s.replace(/\([^)]*\)/, '').trim();
  const outcomeText = field(text, 'status') || field(text, 'outcome');
  const outcome = /reject/i.test(outcomeText) ? 'rejected' : /accept/i.test(outcomeText) ? 'accepted' : 'unclear';
  const data = {
    work_order: field(text, 'work order'),
    work_version: field(text, 'version'),
    agent: { id: idOf(agent), operator: opOf(agent) },
    acceptor: { id: idOf(acceptor), operator: opOf(acceptor) },
    outcome,
    on_time: !/late/i.test(field(text, 'delivered') + field(text, 'on time')),
    paid: /usdc|usd|\$/i.test(field(text, 'payment')),
    amount: Number((field(text, 'payment').match(/[\d.]+/) || [0])[0]),
    currency: (field(text, 'payment').match(/USDC|USD/i) || [''])[0].toUpperCase(),
    confidence: text ? 0.5 : 0,
    quotes: [],
    red_flags: ['offline fixture: no model read this evidence'],
  };
  if (data.agent.operator && data.agent.operator.toLowerCase() === data.acceptor.operator.toLowerCase()) data.red_flags.push('agent and acceptor share an operator');
  return { data, meta: META };
}

export function offlineScorecard({ text = '', imageSha = null, samples = {} }) {
  if (imageSha && samples[imageSha]) return { data: samples[imageSha].scorecard, meta: META };
  const score = Number((field(text, 'score').match(/[\d.]+/) || [0])[0]);
  const scaleM = field(text, 'score').match(/\/\s*([\d.]+)/);
  return {
    data: {
      marketplace: field(text, 'marketplace'),
      agent_id: field(text, 'agent'),
      score,
      scale_max: scaleM ? Number(scaleM[1]) : 100,
      as_of: field(text, 'as of'),
      jobs_reported: Number((field(text, 'jobs').match(/\d+/) || [0])[0]),
      confidence: text ? 0.5 : 0,
    },
    meta: META,
  };
}

export function offlineCorrection(original, corrected) {
  const keys = ['work_version', 'outcome', 'on_time', 'agent', 'acceptor', 'terms'];
  const changed = keys.filter((k) => JSON.stringify(original[k]) !== JSON.stringify(corrected[k] ?? original[k]));
  return {
    data: {
      changed_fields: changed,
      summary: changed.length ? `Correction changes ${changed.join(', ')}.` : 'No field changes.',
      score_effect: changed.some((k) => ['outcome', 'on_time', 'agent', 'acceptor'].includes(k)) ? 'Can move the score.' : 'Does not move the score.',
    },
    meta: META,
  };
}

export function offlineExplain(passport) {
  return {
    data: {
      headline: `Score ${passport.score} from ${passport.inputs.counted} counted receipts`,
      explanation: `Offline mode: no model wrote this. ${passport.inputs.counted} different-owner receipts count; ${passport.inputs.same_owner_weight_zero} same-owner receipts carry zero weight; ${passport.inputs.superseded} receipts were superseded.`,
      cited_receipts: passport.counted_receipts.slice(0, 5),
      gaps: passport.inputs.counted < 8 ? ['fewer than 8 different-owner jobs'] : [],
    },
    meta: META,
  };
}

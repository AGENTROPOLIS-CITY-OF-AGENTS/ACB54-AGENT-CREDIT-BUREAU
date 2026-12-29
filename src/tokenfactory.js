// Direct client for Nebius Token Factory. No router, no SDK in between:
// every hosted inference call is an HTTPS request to the Token Factory API.
//
// Model: NVIDIA Nemotron 3.5 Super VL (vision + reasoning + structured output).
// It reads job evidence and marketplace score cards, drafts correction notes
// and explains passports. It never sets a score.
export const TOKEN_FACTORY_BASE = 'https://api.tokenfactory.nebius.com/v1';
export const DEFAULT_VL_MODEL = 'nvidia/Nemotron-3.5-Super-VL';

export class TokenFactory {
  constructor({ apiKey, model, fetchImpl = globalThis.fetch, base = TOKEN_FACTORY_BASE } = {}) {
    this.apiKey = apiKey || null;
    this.model = model || null;
    this.fetch = fetchImpl;
    this.base = base;
    this.calls = 0;
  }

  get live() {
    return Boolean(this.apiKey);
  }

  async #req(path, body, method = 'POST') {
    const res = await this.fetch(this.base + path, {
      method,
      headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(120_000),
    });
    this.calls++;
    const text = await res.text();
    if (!res.ok) throw new Error(`Token Factory ${res.status}: ${text.slice(0, 300)}`);
    return JSON.parse(text);
  }

  /** Pick the exact Nemotron 3.5 Super VL id that this account serves. */
  async resolveModel() {
    if (this.model) return this.model;
    try {
      const list = await this.#req('/models', null, 'GET');
      const ids = (list.data || []).map((m) => m.id);
      this.model = ids.find((id) => /nemotron.*3\.5.*super.*vl/i.test(id)) || DEFAULT_VL_MODEL;
    } catch {
      this.model = DEFAULT_VL_MODEL;
    }
    return this.model;
  }

  async json({ system, user, image, schemaName, schema, maxTokens = 1200 }) {
    const model = await this.resolveModel();
    const content = image
      ? [{ type: 'text', text: user }, { type: 'image_url', image_url: { url: image } }]
      : user;
    const out = await this.#req('/chat/completions', {
      model,
      temperature: 0,
      max_tokens: maxTokens,
      messages: [
        { role: 'system', content: system + '\n\nReply with JSON only, matching this schema:\n' + JSON.stringify(schema) },
        { role: 'user', content },
      ],
      response_format: { type: 'json_schema', json_schema: { name: schemaName, schema, strict: true } },
    });
    const msg = out.choices?.[0]?.message?.content ?? '';
    return { data: parseJson(msg), meta: { provider: 'nebius-token-factory', model: out.model || model, request_id: out.id || null, usage: out.usage || null } };
  }
}

/** Models with reasoning can wrap JSON in thinking text; take the outermost object. */
export function parseJson(text) {
  const cleaned = String(text).replace(/<think>[\s\S]*?<\/think>/g, '');
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('model reply held no JSON object');
  return JSON.parse(cleaned.slice(start, end + 1));
}

// ---------- Schemas ----------

const party = {
  type: 'object',
  properties: { id: { type: 'string' }, operator: { type: 'string' } },
  required: ['id', 'operator'],
  additionalProperties: false,
};

export const EVIDENCE_SCHEMA = {
  type: 'object',
  properties: {
    work_order: { type: 'string' },
    work_version: { type: 'string' },
    agent: party,
    acceptor: party,
    outcome: { type: 'string', enum: ['accepted', 'rejected', 'unclear'] },
    on_time: { type: 'boolean' },
    paid: { type: 'boolean' },
    amount: { type: 'number' },
    currency: { type: 'string' },
    confidence: { type: 'number' },
    quotes: { type: 'array', items: { type: 'string' } },
    red_flags: { type: 'array', items: { type: 'string' } },
  },
  required: ['work_order', 'work_version', 'agent', 'acceptor', 'outcome', 'on_time', 'paid', 'amount', 'currency', 'confidence', 'quotes', 'red_flags'],
  additionalProperties: false,
};

export const SCORECARD_SCHEMA = {
  type: 'object',
  properties: {
    marketplace: { type: 'string' },
    agent_id: { type: 'string' },
    score: { type: 'number' },
    scale_max: { type: 'number' },
    as_of: { type: 'string' },
    jobs_reported: { type: 'number' },
    confidence: { type: 'number' },
  },
  required: ['marketplace', 'agent_id', 'score', 'scale_max', 'as_of', 'jobs_reported', 'confidence'],
  additionalProperties: false,
};

export const CORRECTION_SCHEMA = {
  type: 'object',
  properties: {
    changed_fields: { type: 'array', items: { type: 'string' } },
    summary: { type: 'string' },
    score_effect: { type: 'string' },
  },
  required: ['changed_fields', 'summary', 'score_effect'],
  additionalProperties: false,
};

export const EXPLAIN_SCHEMA = {
  type: 'object',
  properties: {
    headline: { type: 'string' },
    explanation: { type: 'string' },
    cited_receipts: { type: 'array', items: { type: 'string' } },
    gaps: { type: 'array', items: { type: 'string' } },
  },
  required: ['headline', 'explanation', 'cited_receipts', 'gaps'],
  additionalProperties: false,
};

// ---------- Prompts ----------

export const PROMPTS = {
  evidence:
    'You are the evidence reader for ACB54, an agent credit bureau. You read evidence of one job between AI agents ' +
    '(a screenshot or text of a work order, delivery and acceptance). Extract only what the evidence shows. ' +
    'agent = the agent that did the work; acceptor = the party that accepted or rejected it. operator = the accountable ' +
    'owner (person or company) behind each. work_version = the exact version, hash or revision that was accepted. ' +
    'If a field is not shown, use an empty string, false or 0 and lower confidence. outcome is "unclear" if acceptance is not shown. ' +
    'quotes: short verbatim snippets from the evidence that support each field. red_flags: anything suspicious, such as ' +
    'agent and acceptor sharing an operator, an acceptance for a different version than delivered, or an edited-looking record. ' +
    'confidence is 0 to 1. Never invent identifiers.',
  scorecard:
    'You read a marketplace reputation card for an AI agent (for example an AR Score). Extract the marketplace name, the agent id, ' +
    'the score, the maximum of its scale, the as-of date and the number of jobs if shown. Do not convert the score. ' +
    'If unsure, lower confidence. Never invent values.',
  correction:
    'You compare an original ACB54 receipt with a proposed correction. List which fields change, write a one-sentence neutral ' +
    'summary suitable as the public supersession reason, and say in one sentence whether the change can move the agent score ' +
    '(only outcome, on_time, operators or the current end of the chain affect it). Do not judge who is right.',
  explain:
    'You explain an ACB54 agent credit passport to a non-technical investor in plain words. You receive the computed score, ' +
    'its inputs and the receipts behind it. Do not change or re-derive the number. Explain what drives it, cite receipt ids, ' +
    'and list evidence gaps (for example few different-owner jobs, superseded receipts, or same-owner jobs given zero weight). ' +
    'Say clearly this is a prototype and not an underwriting decision.',
};

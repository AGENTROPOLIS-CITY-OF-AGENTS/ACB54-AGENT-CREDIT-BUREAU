// The bureau: ledger + reported marketplace scores + Token Factory reader.
import fs from 'node:fs';
import path from 'node:path';
import { Ledger, loadOrCreateKey, sha256 } from './receipts.js';
import { scoreAgent, normalizeReported } from './score.js';
import { TokenFactory, PROMPTS, EVIDENCE_SCHEMA, SCORECARD_SCHEMA, CORRECTION_SCHEMA, EXPLAIN_SCHEMA } from './tokenfactory.js';
import { offlineEvidence, offlineScorecard, offlineCorrection, offlineExplain } from './fixtures.js';

const IMAGE_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

export class Bureau {
  constructor({ dataDir = null, signingKeyPem = null, tokenFactory = new TokenFactory(), samples = {} } = {}) {
    this.dataDir = dataDir;
    this.tf = tokenFactory;
    this.samples = samples;
    const saved = dataDir ? readJson(path.join(dataDir, 'state.json')) : null;
    const pem = signingKeyPem || (dataDir ? readText(path.join(dataDir, 'signing-key.pem')) : null);
    this.key = loadOrCreateKey(pem);
    if (dataDir && !signingKeyPem && !pem) {
      fs.mkdirSync(dataDir, { recursive: true });
      fs.writeFileSync(path.join(dataDir, 'signing-key.pem'), this.key.pem, { mode: 0o600 });
    }
    this.ledger = new Ledger(this.key, saved?.entries || []);
    this.reported = saved?.reported || [];
    // Who read which evidence is recorded by the server, never taken from the client.
    this.readings = new Map(saved?.readings || []);
  }

  save() {
    if (!this.dataDir) return;
    fs.mkdirSync(this.dataDir, { recursive: true });
    const tmp = path.join(this.dataDir, 'state.json.tmp');
    fs.writeFileSync(tmp, JSON.stringify({ entries: this.ledger.entries, reported: this.reported, readings: [...this.readings].slice(-500) }));
    fs.renameSync(tmp, path.join(this.dataDir, 'state.json'));
  }

  publicKey() {
    return { alg: 'Ed25519', key_id: this.key.keyId, public_key_raw_b64u: this.key.publicKeyRaw };
  }

  mode() {
    return this.tf.live ? { live: true, provider: 'nebius-token-factory', model: this.tf.model } : { live: false, provider: 'offline-fixture' };
  }

  /** Nemotron 3.5 Super VL reads a screenshot or text of the job and proposes receipt fields. */
  async readEvidence({ image, text }) {
    const input = checkInput({ image, text });
    const evidenceSha = sha256(image || text);
    const result = this.tf.live
      ? await this.tf.json({ system: PROMPTS.evidence, user: text ? `Evidence text:\n${text}` : 'Read this job evidence screenshot.', image, schemaName: 'acb54_evidence', schema: EVIDENCE_SCHEMA })
      : offlineEvidence({ text, imageSha: image ? evidenceSha : null, samples: this.samples });
    const evidence = { sha256: evidenceSha, kind: input, extracted_by: { provider: result.meta.provider, model: result.meta.model, request_id: result.meta.request_id } };
    this.readings.set(evidenceSha, evidence);
    this.save();
    return { proposal: result.data, evidence, usage: result.meta.usage };
  }

  /** Read a marketplace reputation card (e.g. an AR Score) as a reported, unverified score. */
  async readScorecard({ image, text }) {
    checkInput({ image, text });
    const sha = sha256(image || text);
    const result = this.tf.live
      ? await this.tf.json({ system: PROMPTS.scorecard, user: text ? `Score card text:\n${text}` : 'Read this marketplace score card.', image, schemaName: 'acb54_scorecard', schema: SCORECARD_SCHEMA, maxTokens: 600 })
      : offlineScorecard({ text, imageSha: image ? sha : null, samples: this.samples });
    const d = result.data;
    const rec = { ...d, normalized_1000: normalizeReported(d), status: 'reported, unverified', source_sha256: sha, extracted_by: result.meta, recorded_at: new Date().toISOString() };
    this.reported = this.reported.filter((r) => !(r.agent_id === rec.agent_id && r.marketplace === rec.marketplace));
    this.reported.push(rec);
    this.save();
    return rec;
  }

  issue(fields, slip, evidence) {
    const r = this.ledger.issue(fields, slip, this.#evidence(evidence));
    if (r.ok && !r.retried) this.save();
    return r;
  }

  async draftCorrection(originalId, corrected) {
    const original = this.ledger.find(originalId);
    if (!original) return null;
    const result = this.tf.live
      ? await this.tf.json({ system: PROMPTS.correction, user: JSON.stringify({ original: original.body, correction: corrected }), schemaName: 'acb54_correction', schema: CORRECTION_SCHEMA, maxTokens: 500 })
      : offlineCorrection(original.body, corrected);
    return { ...result.data, drafted_by: result.meta };
  }

  supersede(originalId, fields, reason, slip, evidence) {
    const r = this.ledger.supersede(originalId, fields, reason, slip, this.#evidence(evidence));
    if (r.ok) this.save();
    return r;
  }

  passport(agentId) {
    const p = scoreAgent(agentId, this.ledger.entries, (id) => this.ledger.status(id));
    const reported = this.reported.filter((r) => r.agent_id === agentId);
    return { ...p, reported, issued_by: this.key.keyId, note: 'Demo v2. Not an underwriting decision; operator identity and economic events are not independently attested. Reported scores never feed the demo score.' };
  }

  async explain(agentId) {
    const p = this.passport(agentId);
    const receipts = this.ledger.entries.filter((e) => e.body.agent.id === agentId).map((e) => ({ ...e.body, status: this.ledger.status(e.body.id) }));
    const result = this.tf.live
      ? await this.tf.json({ system: PROMPTS.explain, user: JSON.stringify({ passport: p, receipts }), schemaName: 'acb54_explain', schema: EXPLAIN_SCHEMA, maxTokens: 900 })
      : offlineExplain(p);
    return { ...result.data, written_by: result.meta };
  }

  #evidence(e) {
    const known = e && typeof e.sha256 === 'string' ? this.readings.get(e.sha256) : null;
    if (known) return { ...known, confirmed_by_human: false, confirmation_status: 'client_asserted' };
    return { sha256: null, kind: 'manual', extracted_by: { provider: 'manual', model: null, request_id: null }, confirmed_by_human: false, confirmation_status: 'client_asserted' };
  }

  agents() {
    const ids = [...new Set(this.ledger.entries.map((e) => e.body.agent.id))];
    return ids.map((id) => {
      const p = this.passport(id);
      return { agent: id, operator: p.operator, score: p.score, counted: p.inputs.counted, reported: p.reported.map((r) => ({ marketplace: r.marketplace, normalized_1000: r.normalized_1000 })) };
    });
  }
}

function checkInput({ image, text }) {
  if (image) {
    if (typeof image !== 'string' || !IMAGE_RE.test(image)) throw httpError(400, 'image must be a PNG, JPEG or WebP data URL');
    if (image.length > 5_500_000) throw httpError(413, 'image is larger than 4 MB');
    return 'image';
  }
  if (typeof text === 'string' && text.trim().length >= 10 && text.length <= 20_000) return 'text';
  throw httpError(400, 'send evidence as an image data URL or as text (10 to 20,000 characters)');
}


export function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

function readJson(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; }
}
function readText(p) {
  try { return fs.readFileSync(p, 'utf8'); } catch { return null; }
}

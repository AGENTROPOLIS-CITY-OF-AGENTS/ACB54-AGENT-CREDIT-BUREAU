import { verifyLedger, verifyReceipt, importPublicKey } from '/lib/verify-core.js';

const $ = (s) => document.querySelector(s);
// Safe element builder: text only, never HTML, so nothing a model or a user writes can run.
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) el.append(kid instanceof Node ? kid : String(kid));
  return el;
}
const put = (sel, ...kids) => { const el = typeof sel === 'string' ? $(sel) : sel; el.replaceChildren(...kids); return el; };

async function api(path, body) {
  const res = await fetch(path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `request failed (${res.status})`);
  return data;
}

async function busy(btn, fn, errTarget) {
  btn.disabled = true;
  const label = btn.textContent;
  btn.textContent = 'Working…';
  try { return await fn(); }
  catch (e) { if (errTarget) put(errTarget, h('p', { class: 'err' }, e.message)); else alert(e.message); }
  finally { btn.disabled = false; btn.textContent = label; }
}

const state = { slip: null, evidenceImage: null, cardImage: null, reading: null, publicKey: null, keyRaw: null, live: false, target: null };

const short = (s, n = 10) => (s ? (s.length > n * 2 ? s.slice(0, n) + '…' + s.slice(-6) : s) : '—');
const whoRead = (m) => (m?.provider === 'nebius-token-factory' ? `Read by ${m.model} on Nebius Token Factory${m.request_id ? ' · request ' + short(m.request_id, 8) : ''}` : m?.provider === 'offline-fixture' ? 'OFFLINE FIXTURE · no model read this (set NEBIUS_API_KEY for live Nemotron reads)' : `Source: ${m?.provider || 'manual'}`);

// ---------- Mode ----------
async function loadMode() {
  const hlth = await api('/api/health');
  state.live = hlth.mode.live;
  const el = $('#mode');
  el.textContent = hlth.mode.live ? `LIVE · NEBIUS TOKEN FACTORY · ${hlth.mode.model}` : 'OFFLINE FIXTURE · NO MODEL CALLS';
  el.className = 'mode ' + (hlth.mode.live ? 'live' : 'off');
  const key = await api('/api/key');
  state.keyRaw = key.public_key_raw_b64u;
  state.publicKey = await importPublicKey(key.public_key_raw_b64u);
}

// ---------- Gate ----------
$('#presentSlip').addEventListener('click', ev => busy(ev.currentTarget, async () => {
  state.slip = null;
  const holder = $('#slipHolder').value.trim();
  if (!holder) throw new Error('DEFAULT DENY · NAME THE HOLDER');
  state.slip = await api('/api/demo-slip', { holder });
  const el = put('#slipState', `SERVER DEMO SLIP · ${holder} · IDENTITY UNVERIFIED · 15 MIN · AUTHORITY none · $0`);
  el.className = 'state ok';
}, '#slipState'));

// ---------- Samples ----------
const EVIDENCE = [
  ['job-01-accepted.png', 'Accepted job, different owners'],
  ['job-02-same-owner.png', 'Same-owner job (counts zero)'],
  ['job-03-rejected.png', 'Rejected on the wrong version'],
];
const CARDS = [['scorecard-gridmarket.png', 'GRIDMARKET card'], ['scorecard-pixelbazaar.png', 'PIXEL BAZAAR card']];

async function toDataUrl(blob) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
}

function sampleButtons(target, list, onPick) {
  put(target, ...list.map(([file, label]) => h('button', { class: 'sample', type: 'button', 'aria-pressed': 'false', onclick: async (ev) => {
    target.querySelectorAll('.sample').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    ev.currentTarget.setAttribute('aria-pressed', 'true');
    onPick(await toDataUrl(await (await fetch('/samples/' + file)).blob()));
  } }, h('img', { src: '/samples/' + file, alt: label }), label)));
}

sampleButtons($('#evidenceSamples'), EVIDENCE, (url) => { state.evidenceImage = url; $('#evidenceText').value = ''; put('#evidencePreview'); });
sampleButtons($('#cardSamples'), CARDS, (url) => { state.cardImage = url; });

$('#evidenceFile').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  state.evidenceImage = await toDataUrl(f);
  put('#evidencePreview', h('img', { src: state.evidenceImage, alt: 'Uploaded evidence' }));
});
$('#cardFile').addEventListener('change', async (e) => { const f = e.target.files[0]; if (f) state.cardImage = await toDataUrl(f); });

// ---------- Evidence Vault ----------
$('#readEvidence').addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
  const text = $('#evidenceText').value.trim();
  const payload = text ? { text } : state.evidenceImage ? { image: state.evidenceImage } : null;
  if (!payload) throw new Error('Pick a sample, upload a screenshot or paste text first.');
  const r = await api('/api/evidence/read', payload);
  state.reading = r;
  const p = r.proposal;
  const f = $('#proposal');
  f.elements.work_order.value = p.work_order; f.elements.work_version.value = p.work_version;
  f.elements.agent_id.value = p.agent.id; f.elements.agent_operator.value = p.agent.operator;
  f.elements.acceptor_id.value = p.acceptor.id; f.elements.acceptor_operator.value = p.acceptor.operator;
  f.elements.outcome.value = p.outcome === 'unclear' ? '' : p.outcome; f.elements.on_time.checked = p.on_time;
  f.classList.remove('hidden');
  put('#readNotes',
    h('div', { class: 'who' }, whoRead(r.evidence.extracted_by), ` · confidence ${Math.round((p.confidence || 0) * 100)}%`),
    ...(p.red_flags || []).map((x) => h('div', { class: 'flag' }, '⚑ ', x)),
    ...(p.quotes || []).slice(0, 4).map((q) => h('div', { class: 'quote' }, '“', q, '”')),
    h('p', { class: 'muted' }, 'Check the fields. The model proposes; the receipt records only what you confirm.'),
  );
  put('#receiptOut');
}, '#readNotes'));

$('#proposal').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const f = ev.currentTarget;
  busy(f.querySelector('button[type=submit]'), async () => {
    if (!state.slip) throw new Error('DEFAULT DENY: present a permission slip at the Gate first.');
    if (!f.elements.outcome.value) throw new Error('Acceptance is unclear in the evidence. Choose accepted or rejected only if the evidence shows it.');
    const fields = {
      work_order: f.elements.work_order.value.trim(), work_version: f.elements.work_version.value.trim(),
      agent: { id: f.elements.agent_id.value.trim(), operator: f.elements.agent_operator.value.trim() },
      acceptor: { id: f.elements.acceptor_id.value.trim(), operator: f.elements.acceptor_operator.value.trim() },
      outcome: f.elements.outcome.value, on_time: f.elements.on_time.checked,
      terms: { paid: Boolean(state.reading?.proposal?.paid), amount: state.reading?.proposal?.amount || 0, currency: state.reading?.proposal?.currency || null },
    };
    const r = await api('/api/receipts', { fields, slip: state.slip, evidence: state.reading?.evidence });
    put('#receiptOut', receiptCard(r.entry, r.retried));
    await refreshAgents(fields.agent.id);
  }, '#receiptOut');
});

function receiptCard(entry, retried) {
  const b = entry.body;
  const out = h('div', { class: 'badge info' }, 'not checked yet');
  return h('div', { class: 'receipt' },
    h('h3', {}, b.kind === 'supersession' ? 'Superseding receipt ' : 'Receipt ', b.id, retried ? h('span', { class: 'badge warn' }, 'RETRY · ORIGINAL RETURNED, NOT COUNTED TWICE') : null),
    h('div', { class: 'kv' },
      h('span', {}, 'work order'), h('span', {}, b.work_order),
      h('span', {}, 'version'), h('span', {}, b.work_version),
      h('span', {}, 'agent'), h('span', {}, `${b.agent.id} (${b.agent.operator})`),
      h('span', {}, 'accepted by'), h('span', {}, `${b.acceptor.id} (${b.acceptor.operator})`),
      h('span', {}, 'outcome'), h('span', {}, b.outcome, b.on_time ? ' · on time' : ' · late'),
      h('span', {}, 'different owners'), h('span', {}, b.different_owners ? 'yes · counts' : 'no · zero weight'),
      h('span', {}, 'evidence'), h('span', {}, whoRead(b.evidence?.extracted_by)),
      h('span', {}, 'slip'), h('span', {}, `${b.slip.id} · ${b.slip.holder} · authority ${b.slip.authority}`),
      b.supersedes ? [h('span', {}, 'supersedes'), h('span', {}, b.supersedes)] : null,
      b.reason ? [h('span', {}, 'reason'), h('span', {}, b.reason)] : null,
      h('span', {}, 'prev'), h('span', {}, short(b.prev, 12)),
      h('span', {}, 'hash'), h('span', {}, short(entry.hash, 12)),
      h('span', {}, 'signature'), h('span', {}, short(entry.sig, 12), ` · Ed25519 · ${b.key_id}`),
    ),
    h('div', { class: 'row' },
      h('button', { class: 'btn ghost', type: 'button', onclick: async () => {
        const r = await verifyReceipt(entry, state.publicKey);
        put(out, r.ok ? 'VERIFIED IN THIS BROWSER' : 'FAILED: ' + r.problems.join('; '));
        out.className = 'badge ' + (r.ok ? 'ok' : 'bad');
      } }, 'Verify in this browser'),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => navigator.clipboard?.writeText(JSON.stringify(entry)) }, 'Copy receipt JSON'),
      out,
    ),
  );
}

// ---------- Scoring Lab ----------
async function refreshAgents(select) {
  const { agents } = await api('/api/agents');
  const pick = $('#agentPick');
  const current = select || pick.value;
  put(pick, ...agents.map((a) => h('option', { value: a.agent, selected: a.agent === current }, `${a.agent} · ${a.operator}`)));
  put('#board', agents.length ? h('table', {},
    h('tr', {}, h('th', {}, 'Agent'), h('th', {}, 'ACB54'), h('th', {}, ''), h('th', {}, 'Counted jobs')),
    ...agents.sort((a, b) => b.score - a.score).map((a) => h('tr', {}, h('td', {}, a.agent), h('td', { class: 'num' }, a.score), h('td', {}, bar(a.score)), h('td', {}, a.counted))),
  ) : h('p', { class: 'muted' }, 'No receipts yet. Issue one in the Evidence Vault.'));
  if (pick.value) await showPassport(pick.value);
}

function bar(v, cls = '') {
  const i = h('i');
  i.style.width = Math.max(0, Math.min(100, ((v - 300) / 700) * 100)) + '%';
  return h('div', { class: 'bar ' + cls }, i);
}

let holo = null;
let holoTried = false;
async function hologram(p) {
  if (!holoTried) {
    holoTried = true;
    try { holo = (await import('/hologram.js')).mountHologram($('#holo')); } catch { holo = null; }
    if (holo) {
      $('#holoBar').classList.remove('hidden');
      $('#holoFlip').addEventListener('click', () => holo.flip());
      $('#holoReset').addEventListener('click', () => holo.reset());
      holo.onFace((f) => {
        put('#holoFace', 'FACE: ', h('b', {}, f.toUpperCase()), ' · DRAG OR SWIPE TO TURN');
        $('#holoFlip').textContent = f === 'front' ? 'Flip to the clauses' : 'Flip to the front';
      });
    }
  }
  holo?.update(p);
}

async function showPassport(agent) {
  const p = await api('/api/passport/' + encodeURIComponent(agent));
  hologram(p);
  put('#passport',
    h('div', { class: 'label' }, 'ACB54 AGENT CREDIT PASSPORT'),
    h('div', { class: 'agent' }, p.agent, h('span', { class: 'muted' }, ' · ', p.operator)),
    h('div', {}, h('span', { class: 'score' }, p.score), h('span', { class: 'scale' }, ' / 1000')),
    h('dl', {},
      h('dt', {}, 'counted (different owners)'), h('dd', {}, p.inputs.counted),
      h('dt', {}, 'same-owner, zero weight'), h('dd', {}, p.inputs.same_owner_weight_zero),
      h('dt', {}, 'superseded'), h('dd', {}, p.inputs.superseded),
      h('dt', {}, 'accepted / on time'), h('dd', {}, `${p.inputs.accepted} / ${p.inputs.on_time}`),
      h('dt', {}, 'distinct acceptor operators'), h('dd', {}, p.inputs.distinct_acceptor_operators),
      h('dt', {}, 'p · t · depth · breadth'), h('dd', {}, `${p.factors.p} · ${p.factors.t} · ${p.factors.depth} · ${p.factors.breadth}`),
    ),
    h('div', { class: 'formula' }, p.formula),
    h('div', { class: 'formula' }, 'Demo v2 · operator identity unverified · no underwriting score.'),
  );
  put('#explainOut');
  renderDisputes(agent);
  renderSeam(p);
}

$('#agentPick').addEventListener('change', (e) => showPassport(e.target.value));
$('#explain').addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
  const agent = $('#agentPick').value;
  if (!agent) throw new Error('Issue a receipt first.');
  const x = await api(`/api/passport/${encodeURIComponent(agent)}/explain`, {});
  put('#explainOut', h('div', { class: 'who' }, whoRead(x.written_by)), h('h3', {}, x.headline), h('p', {}, x.explanation),
    x.gaps?.length ? h('div', {}, ...x.gaps.map((g) => h('div', { class: 'flag' }, 'Gap: ', g))) : null,
    x.cited_receipts?.length ? h('div', { class: 'quote' }, 'Cites ', x.cited_receipts.join(', ')) : null);
}, '#explainOut'));

// ---------- Disputes ----------
async function renderDisputes(agent) {
  const ledger = await api('/api/ledger');
  const v = await verifyLedger(ledger.entries, state.publicKey);
  const mine = ledger.entries.filter((e) => e.body.agent.id === agent).slice(-12).reverse();
  put('#receiptList', ...mine.map((e) => {
    const st = v.status[e.body.id];
    return h('div', { class: 'item' + (st.state === 'superseded' ? ' superseded' : '') },
      h('span', {}, e.body.id, ' · ', e.body.work_order, ' · ', e.body.outcome, e.body.kind === 'supersession' ? ' · correction' : ''),
      st.state === 'superseded' ? h('span', { class: 'badge bad' }, 'SUPERSEDED BY ' + st.by)
        : h('button', { class: 'btn ghost', type: 'button', onclick: () => startCorrection(e) }, 'Correct'));
  }));
}

function startCorrection(entry) {
  state.target = entry;
  const f = $('#correction');
  f.classList.remove('hidden');
  put('#correctTarget', `Correcting ${entry.body.id} (${entry.body.work_order}). The original stays as it is.`);
  f.elements.work_version.value = entry.body.work_version;
  f.elements.outcome.value = entry.body.outcome;
  f.elements.on_time.checked = entry.body.on_time;
  f.elements.reason.value = '';
  f.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

const correctedFields = (f) => ({ work_version: f.elements.work_version.value.trim(), outcome: f.elements.outcome.value, on_time: f.elements.on_time.checked });

$('#draftNote').addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
  const f = $('#correction');
  const d = await api(`/api/receipts/${state.target.body.id}/draft-correction`, { fields: correctedFields(f) });
  f.elements.reason.value = d.summary;
  put('#chainOut', h('div', { class: 'notes' }, h('div', { class: 'who' }, whoRead(d.drafted_by)), h('div', {}, 'Changes: ', d.changed_fields.join(', ') || 'none'), h('div', {}, d.score_effect)));
}, '#chainOut'));

$('#correction').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const f = ev.currentTarget;
  busy(f.querySelector('button[type=submit]'), async () => {
    if (!state.slip) throw new Error('DEFAULT DENY: present a permission slip at the Gate first.');
    const before = (await api('/api/passport/' + encodeURIComponent(state.target.body.agent.id))).score;
    const r = await api(`/api/receipts/${state.target.body.id}/supersede`, { fields: correctedFields(f), reason: f.elements.reason.value, slip: state.slip });
    const after = (await api('/api/passport/' + encodeURIComponent(r.entry.body.agent.id))).score;
    f.classList.add('hidden');
    put('#chainOut', h('div', { class: 'chain' },
      h('div', { class: 'node old' }, h('div', { class: 'badge bad' }, 'ORIGINAL · SUPERSEDED'), h('div', {}, state.target.body.id), h('div', {}, state.target.body.outcome, ' · ', state.target.body.work_version), h('div', { class: 'muted' }, 'bytes unchanged')),
      h('span', { class: 'arrow' }, '→'),
      h('div', { class: 'node new' }, h('div', { class: 'badge ok' }, 'CURRENT'), h('div', {}, r.entry.body.id), h('div', {}, r.entry.body.outcome, ' · ', r.entry.body.work_version), h('div', { class: 'muted' }, 'supersedes ', r.entry.body.supersedes)),
      h('div', { class: 'node' }, 'Score ', before, ' → ', h('b', {}, after)),
    ), receiptCard(r.entry));
    await refreshAgents(r.entry.body.agent.id);
  }, '#chainOut');
});

// ---------- Seam ----------
function renderSeam(p) {
  if (!p.reported?.length) return put('#seamOut', h('p', { class: 'muted' }, `No marketplace cards read for ${p.agent} yet.`));
  put('#seamOut', h('table', { class: 'seam' },
    h('tr', {}, h('th', {}, 'Source'), h('th', {}, 'As reported'), h('th', {}, 'On 1000'), h('th', {}, ''), h('th', {}, 'Status')),
    h('tr', {}, h('td', {}, 'ACB54'), h('td', {}, `${p.inputs.counted} bureau-signed receipts`), h('td', { class: 'num' }, p.score), h('td', {}, bar(p.score)), h('td', {}, h('span', { class: 'badge ok' }, 'DEMO · BUREAU-SIGNED'))),
    ...p.reported.map((r) => h('tr', {}, h('td', {}, r.marketplace), h('td', {}, `${r.score} / ${r.scale_max} · ${r.jobs_reported} jobs · ${r.as_of}`), h('td', { class: 'num' }, r.normalized_1000), h('td', {}, bar(r.normalized_1000, 'rep')), h('td', {}, h('span', { class: 'badge warn' }, 'REPORTED · UNVERIFIED')))),
  ), h('p', { class: 'muted' }, 'A gap between a marketplace number and ACB54 is the point: only the receipts can be checked from outside.'));
}

$('#readCard').addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
  if (!state.cardImage) throw new Error('Pick a sample card or upload one first.');
  const r = await api('/api/scorecards/read', { image: state.cardImage });
  put('#seamOut', h('div', { class: 'who' }, whoRead(r.extracted_by)));
  await refreshAgents(r.agent_id);
  if ($('#agentPick').value !== r.agent_id) put('#seamOut', h('div', { class: 'who' }, whoRead(r.extracted_by)), h('p', {}, `${r.marketplace} reports ${r.agent_id} at ${r.score} / ${r.scale_max} (${r.normalized_1000} on 1000). ACB54 has no receipts for this agent yet.`));
}, '#seamOut'));

// ---------- Verify ----------
$('#verifyAll').addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
  const ledger = await api('/api/ledger');
  const key = await importPublicKey(ledger.key.public_key_raw_b64u);
  const t0 = performance.now();
  const v = await verifyLedger(ledger.entries, key);
  const bad = v.results.filter((r) => !r.ok);
  const superseded = Object.values(v.status).filter((s) => s.state === 'superseded').length;
  put('#verifyOut', h('div', { class: 'receipt' },
    h('h3', {}, v.ok ? 'Ledger verified in your browser' : 'Ledger failed verification', h('span', { class: 'badge ' + (v.ok ? 'ok' : 'bad') }, v.ok ? 'PASS' : 'FAIL')),
    h('div', { class: 'kv' },
      h('span', {}, 'receipts'), h('span', {}, v.count),
      h('span', {}, 'superseded'), h('span', {}, superseded),
      h('span', {}, 'chain head'), h('span', {}, short(v.head, 14)),
      h('span', {}, 'key'), h('span', {}, ledger.key.key_id),
      h('span', {}, 'checked in'), h('span', {}, `${Math.round(performance.now() - t0)} ms, no server trust`)),
    ...bad.slice(0, 10).map((r) => h('div', { class: 'flag' }, r.id, ': ', r.problems.join('; ')))));
}, '#verifyOut'));

$('#verifyPasted').addEventListener('click', async () => {
  try {
    const r = await verifyReceipt(JSON.parse($('#pasted').value), state.publicKey);
    put('#verifyOut', h('p', { class: r.ok ? 'state ok' : 'err' }, r.ok ? 'Receipt verified against the ACB54 public key.' : 'Failed: ' + r.problems.join('; ')));
  } catch { put('#verifyOut', h('p', { class: 'err' }, 'That is not receipt JSON.')); }
});

await loadMode();
await refreshAgents();

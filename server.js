// ACB54 Agent Credit Bureau server. Node 20+, no dependencies.
//   NEBIUS_API_KEY        Token Factory key (server side only; never sent to the browser)
//   ACB54_VL_MODEL        optional exact model id; otherwise picked from GET /v1/models
//   ACB54_SIGNING_KEY     optional Ed25519 PKCS8 PEM; otherwise generated into ./data
//   ACB54_DATA_DIR        default ./data
//   ACB54_DAILY_MODEL_CALLS  cap on Token Factory calls per day (default 300) to protect credits
//   PORT                  default 8054
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Bureau } from './src/bureau.js';
import { TokenFactory } from './src/tokenfactory.js';
import { DemoGate } from './src/demo-gate.js';
import { reviewEvidence } from './src/evidence-review.js';
import { loadSamples } from './scripts/samples.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8054);
const DAILY_CAP = Number(process.env.ACB54_DAILY_MODEL_CALLS || 300);
const MAX_BODY = 6_000_000;

export function createServer({ bureau, dailyCap = DAILY_CAP } = {}) {
  const hits = new Map();
  const demoGate = new DemoGate();
  let day = today();
  let modelCalls = 0;

  function allowModelCall(ip) {
    if (today() !== day) { day = today(); modelCalls = 0; hits.clear(); }
    const list = (hits.get(ip) || []).filter((t) => Date.now() - t < 10 * 60_000);
    if (list.length >= 20) return 'Too many reads from this address. Try again in a few minutes.';
    if (bureau.tf.live && modelCalls >= dailyCap) return 'The daily Token Factory budget for this demo is used up. It resets at midnight UTC.';
    list.push(Date.now());
    hits.set(ip, list);
    modelCalls++;
    return null;
  }

  const routes = [
    ['GET', /^\/api\/health$/, () => ({ ok: true, mode: bureau.mode(), receipts: bureau.ledger.entries.length, key_id: bureau.key.keyId })],
    ['GET', /^\/api\/key$/, () => bureau.publicKey()],
    ['GET', /^\/api\/ledger$/, () => ({ key: bureau.publicKey(), head: bureau.ledger.head, entries: bureau.ledger.entries })],
    ['GET', /^\/api\/receipts\/([A-Z0-9-]+)$/, (_r, m) => {
      const e = bureau.ledger.find(m[1]);
      if (!e) throw status(404, 'no such receipt');
      return { entry: e, status: bureau.ledger.status(m[1]) };
    }],
    ['GET', /^\/api\/agents$/, () => ({ agents: bureau.agents() })],
    ['GET', /^\/api\/passport\/([\w.:@-]+)\/evidence-review$/, (_r, m) => reviewEvidence(decodeURIComponent(m[1]), bureau.ledger.entries, bureau.key.publicKeyRaw)],
    ['GET', /^\/api\/passport\/([\w.:@-]+)$/, (_r, m) => bureau.passport(decodeURIComponent(m[1]))],
    ['POST', /^\/api\/demo-slip$/, (_req, _m, body) => { const slip=demoGate.issue(body.holder); if(!slip) throw status(400,'invalid holder or demo capacity reached'); return slip; }],
    ['POST', /^\/api\/evidence\/read$/, async (req, _m, body) => { gate(req); return bureau.readEvidence(body); }],
    ['POST', /^\/api\/scorecards\/read$/, async (req, _m, body) => { gate(req); return bureau.readScorecard(body); }],
    ['POST', /^\/api\/passport\/([\w.:@-]+)\/explain$/, async (req, m) => { gate(req); return bureau.explain(decodeURIComponent(m[1])); }],
    ['POST', /^\/api\/receipts$/, async (_req, _m, body) => wrap(bureau.issue(body.fields || {}, checkedSlip(body.slip), body.evidence))],
    ['POST', /^\/api\/receipts\/([A-Z0-9-]+)\/draft-correction$/, async (req, m, body) => {
      gate(req);
      const d = await bureau.draftCorrection(m[1], body.fields || {});
      if (!d) throw status(404, 'no such receipt');
      return d;
    }],
    ['POST', /^\/api\/receipts\/([A-Z0-9-]+)\/supersede$/, async (_req, m, body) => wrap(bureau.supersede(m[1], body.fields || {}, body.reason, checkedSlip(body.slip), body.evidence))],
  ];

  function checkedSlip(input) {
    const slip = demoGate.validate(input);
    if(!slip) throw status(403,'DEFAULT DENY: missing, expired or invalid server-issued demo slip');
    return slip;
  }

  function gate(req) {
    const why = allowModelCall(req.socket.remoteAddress || 'unknown');
    if (why) throw status(429, why);
  }

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (url.pathname.startsWith('/api/')) {
        const route = routes.find(([m, re]) => m === req.method && re.test(url.pathname));
        if (!route) return send(res, 404, { error: 'not found' });
        const body = req.method === 'POST' ? await readBody(req) : null;
        const out = await route[2](req, url.pathname.match(route[1]), body || {});
        return send(res, out?.__status || 200, out?.__status ? out.payload : out);
      }
      return serveStatic(url.pathname, res);
    } catch (err) {
      const code = err.status || 500;
      if (code >= 500) console.error(err.message);
      return send(res, code, { error: code >= 500 && !/Token Factory/.test(err.message) ? 'server error' : err.message });
    }
  });
}

function wrap(r) {
  if (!r.ok) throw status(r.status, r.error);
  return { __status: r.status, payload: { retried: Boolean(r.retried), entry: r.entry } };
}

function status(code, message) {
  const e = new Error(message);
  e.status = code;
  return e;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(status(413, 'request too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(status(400, 'body must be JSON')); }
    });
    req.on('error', reject);
  });
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.glb': 'model/gltf-binary' };
const STATIC = [
  ['/lib/', path.join(ROOT, 'src'), new Set(['canonical.js', 'verify-core.js'])],
  ['/samples/', path.join(ROOT, 'samples'), null],
  ['/', path.join(ROOT, 'public'), null],
];

function serveStatic(pathname, res) {
  for (const [prefix, dir, allow] of STATIC) {
    if (!pathname.startsWith(prefix)) continue;
    let rel = decodeURIComponent(pathname.slice(prefix.length)) || 'index.html';
    if (rel.endsWith('/')) rel += 'index.html';
    if (allow && !allow.has(rel)) continue;
    const file = path.resolve(dir, rel);
    if (!file.startsWith(dir + path.sep)) return send(res, 403, { error: 'forbidden' });
    if (fs.existsSync(file) && fs.statSync(file).isFile()) {
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', ...SECURITY, 'Cache-Control': 'no-cache' });
      return fs.createReadStream(file).pipe(res);
    }
  }
  return send(res, 404, { error: 'not found' });
}

const SECURITY = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'",
};

function send(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', ...SECURITY });
  res.end(JSON.stringify(obj));
}

const today = () => new Date().toISOString().slice(0, 10);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const tf = new TokenFactory({ apiKey: process.env.NEBIUS_API_KEY, model: process.env.ACB54_VL_MODEL });
  if (tf.live) await tf.resolveModel();
  const bureau = new Bureau({
    dataDir: process.env.ACB54_DATA_DIR || path.join(ROOT, 'data'),
    signingKeyPem: process.env.ACB54_SIGNING_KEY || null,
    tokenFactory: tf,
    samples: loadSamples(),
  });
  createServer({ bureau }).listen(PORT, () => {
    console.log(`ACB54 on http://localhost:${PORT}  mode=${tf.live ? 'Token Factory · ' + tf.model : 'offline fixture (set NEBIUS_API_KEY for live reads)'}  key=${bureau.key.keyId}`);
  });
}

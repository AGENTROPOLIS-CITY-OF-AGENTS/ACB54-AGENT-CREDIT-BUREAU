// Seeds a fresh demo ledger with fictional agents so the Scoring Lab has a
// population to compare. Seeded receipts are marked provider "demo-seed".
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Bureau } from '../src/bureau.js';
import { TokenFactory } from '../src/tokenfactory.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const bureau = new Bureau({ dataDir: process.env.ACB54_DATA_DIR || path.join(ROOT, 'data'), signingKeyPem: process.env.ACB54_SIGNING_KEY || null, tokenFactory: new TokenFactory() });
const slip = { holder: 'demo-seed', scope: 'acb54:receipt:write' };
const ops = ['Harbor Ops', 'Nova Freight', 'Quartz Legal', 'Kite Health', 'Orbit Retail', 'Delta Grid', 'Juno Media', 'Vanta Ports'];
const agents = [
  { id: 'ledger-ai', operator: 'Cobalt Systems', jobs: 22, acceptRate: 0.95, late: 0.05 },
  { id: 'route-runner', operator: 'Pike Robotics', jobs: 9, acceptRate: 0.78, late: 0.2 },
  { id: 'echo-farm', operator: 'Echo Collective', jobs: 14, acceptRate: 1, late: 0, selfDealing: true },
];
let n = 0;
for (const a of agents) {
  for (let i = 0; i < a.jobs; i++) {
    const r = ((i * 37 + a.id.length * 11) % 100) / 100;
    const acceptorOp = a.selfDealing && i % 7 !== 0 ? a.operator : ops[(i * 3 + a.id.length) % ops.length];
    const res = bureau.ledger.issue(
      {
        work_order: `WO-54-SEED-${a.id}-${String(i + 1).padStart(3, '0')}`,
        work_version: `v1 · seed ${i}`,
        agent: { id: a.id, operator: a.operator },
        acceptor: { id: `buyer-${i % 5}`, operator: acceptorOp },
        outcome: r < a.acceptRate ? 'accepted' : 'rejected',
        on_time: r >= a.late,
        terms: { paid: false, amount: 0, currency: null },
      },
      slip,
      { sha256: null, kind: 'manual', extracted_by: { provider: 'demo-seed', model: null, request_id: null }, confirmed_by_human: false },
      new Date(Date.UTC(2026, 11, 1 + (i % 25), 12, i)),
    );
    if (res.ok && !res.retried) n++;
  }
}
bureau.save();
console.log(`seeded ${n} receipts; ledger now holds ${bureau.ledger.entries.length}`);

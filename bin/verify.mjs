#!/usr/bin/env node
// Verify an ACB54 ledger from outside, with nothing but the file and the public key.
//   node bin/verify.mjs ledger.json            (key read from the file)
//   node bin/verify.mjs https://host/api/ledger
//   node bin/verify.mjs ledger.json --key <raw base64url Ed25519 key>   (pin a key you got elsewhere)
import fs from 'node:fs';
import { verifyLedger, importPublicKey } from '../src/verify-core.js';

const [src, flag, pinned] = process.argv.slice(2);
if (!src) { console.error('usage: verify.mjs <ledger.json | url> [--key <raw b64url>]'); process.exit(2); }
const ledger = /^https?:\/\//.test(src) ? await (await fetch(src)).json() : JSON.parse(fs.readFileSync(src, 'utf8'));
const keyRaw = flag === '--key' ? pinned : ledger.key?.public_key_raw_b64u;
if (flag !== '--key') console.warn('note: using the key inside the ledger file; pass --key to pin one you obtained separately');
const v = await verifyLedger(ledger.entries, await importPublicKey(keyRaw));
const superseded = Object.entries(v.status).filter(([, s]) => s.state === 'superseded');
console.log(`${v.ok ? 'PASS' : 'FAIL'}  receipts=${v.count}  superseded=${superseded.length}  head=${v.head.slice(0, 16)}…`);
for (const r of v.results.filter((x) => !x.ok)) console.log(`  ${r.id}: ${r.problems.join('; ')}`);
for (const [id, s] of superseded) console.log(`  ${id} superseded by ${s.by}`);
process.exit(v.ok ? 0 : 1);

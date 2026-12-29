// Maps each sample image (as the browser sends it, a data URL) to its expected reading,
// for offline mode only.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256 } from '../src/receipts.js';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'samples');

export function sampleDataUrl(name) {
  return 'data:image/png;base64,' + fs.readFileSync(path.join(DIR, name)).toString('base64');
}

export function loadSamples() {
  const manifest = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8'));
  const out = {};
  for (const [name, v] of Object.entries(manifest)) {
    if (!name.endsWith('.png')) continue;
    out[sha256(sampleDataUrl(name))] = v;
  }
  return out;
}

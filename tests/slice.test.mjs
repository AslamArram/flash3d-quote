// Node check: slice a 20 mm cube with the same overrides the page uses.
import { createRequire } from 'module';
import fs from 'fs';
import { buildOverrides, gramsFromUsage, priceFor, infillLineDistance } from '../slicer-settings.js';
import { CONFIG } from '../config.js';
const require = createRequire(import.meta.url);
const { CuraWASM } = require(process.argv[2] + '/node_modules/@toybox-labs/cura-wasm');
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exit(1); } console.log('ok', m); };

assert(infillLineDistance(0.4, 20, 'grid') === 4, 'grid 20% line distance 4 mm');
assert(Math.abs(infillLineDistance(0.6, 15, 'cubic') - 12) < 1e-9, 'cubic 15% at 0.6 mm = 12 mm');
assert(infillLineDistance(0.4, 0, 'grid') === 0, '0% infill gives 0');
assert(priceFor(10.2, 0, 2, CONFIG) === 62, '10.2 g x 3 EGP rounded up, x2');

async function run(infill) {
  const s = { ...CONFIG.slicer, infillPercent: infill };
  const slicer = new CuraWASM({ overrides: buildOverrides(s) });
  const buf = fs.readFileSync(process.argv[3]);
  const { metadata } = await slicer.slice(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), 'stl');
  await slicer.destroy();
  return metadata;
}
const full = await run(100);
assert(Math.abs(full.filamentUsage - 8000) / 8000 < 0.03, `100% infill cube ~8000 mm3 (got ${full.filamentUsage})`);
const low = await run(15);
assert(low.filamentUsage < full.filamentUsage * 0.7, `15% infill uses clearly less (got ${low.filamentUsage})`);
console.log('15% cube grams', gramsFromUsage(low.filamentUsage, CONFIG.densityGPerCm3).toFixed(2));

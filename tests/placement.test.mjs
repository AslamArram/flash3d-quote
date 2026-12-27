// node tests/placement.test.mjs <cura-spike-dir> <tshape.stl>
// Checks the plate-placement maths and that the weight follows the chosen position.
import assert from 'node:assert/strict';
import fs from 'fs';
import { createRequire } from 'module';
import * as THREE from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { mergedPositions, orient, toBinarySTL, turn, faceDown, plateAngles, placementText } from '../preview/placement.js';
import { buildOverrides, gramsFromUsage } from '../slicer-settings.js';
import { CONFIG } from '../config.js';
const require = createRequire(import.meta.url);
const { CuraWASM } = require(process.argv[2] + '/node_modules/@toybox-labs/cura-wasm');

const raw = fs.readFileSync(process.argv[3]);
const geo = new STLLoader().parse(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
const pos = mergedPositions(new THREE.Mesh(geo));
const I = new THREE.Quaternion();

// Angles and text
assert.deepEqual(plateAngles(I), { x: 0, y: 0, z: 0 });
assert.match(placementText(I), /كما في الملف/);
const flip = turn(I, 'x', 180);
assert.equal(Math.abs(plateAngles(flip).x), 180);
// Following the angles in order (fixed X, then Y, then Z) must give back the same position.
const back = (a) => turn(turn(turn(I, 'x', a.x), 'y', a.y), 'z', a.z);
const xy = turn(turn(I, 'x', 90), 'y', 90);
for (const q of [flip, xy, turn(xy, 'z', 37), faceDown(turn(I, 'y', 30), { x: 0.3, y: -0.5, z: 0.8 })]) {
  assert.ok(back(plateAngles(q)).angleTo(q) < 0.003, 'angles rebuild the same position');
}
console.log('angles OK:', placementText(xy));

// Sitting on the plate
const o = orient(pos, flip);
let minZ = Infinity; for (let i = 2; i < o.pos.length; i += 3) minZ = Math.min(minZ, o.pos[i]);
assert.ok(Math.abs(minZ) < 1e-4, 'lowest point on the plate');
assert.ok(Math.abs(o.size.z - 25) < 1e-3 && Math.abs(o.size.x - 40) < 1e-3, 'size kept');

// Tapping the top face (normal +Z) puts it down: same as flipping
const fd = faceDown(I, { x: 0, y: 0, z: 1 });
const v = new THREE.Vector3(0, 0, 1).applyQuaternion(fd);
assert.ok(v.z < -0.999, 'top face now faces the plate');

// Weight follows the position (supports)
async function grams(q) {
  const stl = toBinarySTL(orient(pos, q).pos);
  const s = new CuraWASM({ overrides: buildOverrides(CONFIG.slicer) });
  const { metadata } = await s.slice(stl, 'stl'); await s.destroy();
  return gramsFromUsage(metadata.filamentUsage, CONFIG.densityGPerCm3) * CONFIG.gramsCorrection;
}
const up = await grams(I), down = await grams(flip);
console.log(`T shape as drawn ${up.toFixed(1)} g, flipped ${down.toFixed(1)} g`);
assert.ok(down < up * 0.7, 'flipped needs no supports, so clearly lighter');
console.log('placement OK');

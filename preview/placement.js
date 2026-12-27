// How the model sits on the build plate (trial, Dec 27). Pure maths on top of three.js,
// shared by the page and the node test. File coordinates: Z is up, the plate is z = 0.
import * as THREE from 'three';

// All triangles of a loaded model as one flat array, in file coordinates.
export function mergedPositions(obj) {
  obj.updateMatrixWorld(true);
  const parts = []; let n = 0;
  obj.traverse((o) => {
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    const a = g.attributes.position.array; parts.push(a); n += a.length;
  });
  const out = new Float32Array(n); let off = 0;
  for (const a of parts) { out.set(a, off); off += a.length; }
  return out;
}

// Turn the model by q, then sit it on the plate (lowest point at z = 0, centred in x and y).
export function orient(pos, q) {
  const v = new THREE.Vector3(), out = new Float32Array(pos.length);
  const min = new THREE.Vector3(Infinity, Infinity, Infinity), max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  for (let i = 0; i < pos.length; i += 3) {
    v.set(pos[i], pos[i + 1], pos[i + 2]).applyQuaternion(q);
    out[i] = v.x; out[i + 1] = v.y; out[i + 2] = v.z; min.min(v); max.max(v);
  }
  const cx = (min.x + max.x) / 2, cy = (min.y + max.y) / 2, mz = min.z;
  for (let i = 0; i < out.length; i += 3) { out[i] -= cx; out[i + 1] -= cy; out[i + 2] -= mz; }
  return { pos: out, size: { x: max.x - min.x, y: max.y - min.y, z: max.z - min.z } };
}

// Binary STL of a flat triangle array (normals left 0; slicers work them out).
export function toBinarySTL(pos) {
  const tris = pos.length / 9, buf = new ArrayBuffer(84 + tris * 50), dv = new DataView(buf);
  dv.setUint32(80, tris, true);
  let o = 84;
  for (let t = 0; t < tris; t++) {
    o += 12;
    for (let k = 0; k < 9; k++) { dv.setFloat32(o, pos[t * 9 + k], true); o += 4; }
    o += 2;
  }
  return buf;
}

// Turn by deg around one of the plate's fixed axes ('x', 'y' or 'z').
export function turn(q, axis, deg) {
  const a = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) }[axis];
  return new THREE.Quaternion().setFromAxisAngle(a, THREE.MathUtils.degToRad(deg)).multiply(q).normalize();
}

// Put the face with this normal (in the current, turned position) flat on the plate.
export function faceDown(q, normal) {
  const n = new THREE.Vector3(normal.x, normal.y, normal.z).normalize();
  return new THREE.Quaternion().setFromUnitVectors(n, new THREE.Vector3(0, 0, -1)).multiply(q).normalize();
}

// The same turn as three angles: first around the plate's X, then Y, then Z (fixed axes).
// Fixed X then Y then Z is three.js Euler order 'ZYX'.
export function plateAngles(q) {
  const e = new THREE.Euler().setFromQuaternion(q, 'ZYX');
  const r = (a) => { let d = Math.round(THREE.MathUtils.radToDeg(a) * 10) / 10; if (Object.is(d, -0) || Math.abs(d) < 0.05) d = 0; return d; };
  return { x: r(e.x), y: r(e.y), z: r(e.z) };
}

// Line for the WhatsApp order.
export function placementText(q) {
  const a = plateAngles(q);
  if (!a.x && !a.y && !a.z) return 'وضع المجسم: كما في الملف بدون تدوير';
  return `وضع المجسم: تدوير X ${a.x}° ثم Y ${a.y}° ثم Z ${a.z}° (حول محاور السطح الثابتة)`;
}

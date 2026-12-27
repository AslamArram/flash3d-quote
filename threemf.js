// 3MF reader for slicer project files (Orca, Bambu, Prusa) as well as plain 3MF.
// Handles what three's ThreeMFLoader misses: components kept in other files of the package (p:path,
// the 3MF production extension), their transforms, and the build item transform.
// Leaves out parts the slicer marks as not solid (negative parts, modifiers, support blockers/enforcers)
// and build items with printable="0". Returns one flat triangle array in millimetres (file coordinates).
import { unzipSync, strFromU8 } from 'three/addons/libs/fflate.module.js';

const NOT_SOLID = new Set(['negative_part', 'modifier_part', 'support_blocker', 'support_enforcer']);
const attr = (tag, name) => { const m = tag.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`)); return m ? m[1] : null; };
const norm = (p) => (p || '').replace(/^\//, '');

// 3MF transform "m00 m01 m02 m10 m11 m12 m20 m21 m22 m30 m31 m32": p' = [x y z 1] * M.
const IDENT = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
function parseT(s) { if (!s) return IDENT; const v = s.trim().split(/\s+/).map(Number); return v.length === 12 && v.every(Number.isFinite) ? v : IDENT; }
function mul(a, b) { // apply a first, then b
  const r = new Array(12);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
  for (let j = 0; j < 3; j++) r[9 + j] = a[9] * b[j] + a[10] * b[3 + j] + a[11] * b[6 + j] + b[9 + j];
  return r;
}

const UNIT = { micron: 0.001, millimeter: 1, centimeter: 10, inch: 25.4, foot: 304.8, meter: 1000 };

// Objects of one .model file: id -> { mesh: {v: Float64Array, t: Uint32Array} } or { components: [...] }.
function parseModelFile(xml) {
  const unit = UNIT[attr(xml.match(/<model\b[^>]*>/)?.[0] || '', 'unit') || 'millimeter'] ?? 1;
  const objects = new Map();
  const re = /<object\b([^>]*)>([\s\S]*?)<\/object>/g; let m;
  while ((m = re.exec(xml))) {
    const id = attr(m[1], 'id'), body = m[2];
    const type = attr(m[1], 'type');
    if (type && !['model', 'solidsupport'].includes(type)) continue; // 'support', 'surface', 'other' are not printed solid
    if (body.includes('<mesh')) {
      const vs = []; const vr = /<vertex\b([^>]*)\/?>/g; let v;
      while ((v = vr.exec(body))) vs.push(+attr(v[1], 'x') * unit, +attr(v[1], 'y') * unit, +attr(v[1], 'z') * unit);
      const ts = []; const tr = /<triangle\b([^>]*)\/?>/g; let t;
      while ((t = tr.exec(body))) ts.push(+attr(t[1], 'v1'), +attr(t[1], 'v2'), +attr(t[1], 'v3'));
      objects.set(id, { mesh: { v: Float64Array.from(vs), t: Uint32Array.from(ts) } });
    } else if (body.includes('<component')) {
      const comps = []; const cr = /<component\b([^>]*)\/?>/g; let c;
      while ((c = cr.exec(body))) comps.push({ objectid: attr(c[1], 'objectid'), path: attr(c[1], 'p:path'), t: parseT(attr(c[1], 'transform')) });
      objects.set(id, { components: comps });
    }
  }
  return objects;
}

// Which parts of which object are not solid, from Orca/Bambu Metadata/model_settings.config.
function notSolidParts(files) {
  const out = new Set(); const cfg = files['Metadata/model_settings.config'] || files['Metadata/Slic3r_PE_model.config'];
  if (!cfg) return out;
  const xml = strFromU8(cfg);
  const ore = /<object\b([^>]*)>([\s\S]*?)<\/object>/g; let o;
  while ((o = ore.exec(xml))) {
    const oid = attr(o[1], 'id'); const pre = /<part\b([^>]*)>/g; let p;
    while ((p = pre.exec(o[2]))) {
      const st = attr(p[1], 'subtype') || attr(p[1], 'type');
      if (st && NOT_SOLID.has(st)) out.add(`${oid}/${attr(p[1], 'id')}`);
    }
  }
  return out;
}

export function read3mf(buffer) {
  const files = unzipSync(new Uint8Array(buffer));
  const rels = files['_rels/.rels'] ? strFromU8(files['_rels/.rels']) : '';
  const start = norm(rels.match(/Target="([^"]*\.model)"/i)?.[1]) || '3D/3dmodel.model';
  const cache = new Map();
  const load = (path) => {
    const p = norm(path) || start;
    if (!cache.has(p)) { if (!files[p]) throw new Error(`missing ${p}`); cache.set(p, parseModelFile(strFromU8(files[p]))); }
    return cache.get(p);
  };
  const skip = notSolidParts(files);
  const report = { items: 0, skippedItems: 0, parts: 0, skippedParts: [] };
  const out = [];
  const emit = (mesh, T) => {
    const { v, t } = mesh;
    for (let i = 0; i < t.length; i++) {
      const k = t[i] * 3, x = v[k], y = v[k + 1], z = v[k + 2];
      out.push(x * T[0] + y * T[3] + z * T[6] + T[9], x * T[1] + y * T[4] + z * T[7] + T[10], x * T[2] + y * T[5] + z * T[8] + T[11]);
    }
  };
  const walk = (path, id, T, topId, depth) => {
    if (depth > 16) throw new Error('components nested too deep');
    const obj = load(path).get(id);
    if (!obj) throw new Error(`object ${id} not found in ${norm(path) || start}`);
    if (obj.mesh) { report.parts++; emit(obj.mesh, T); return; }
    for (const c of obj.components) {
      if (depth === 0 && skip.has(`${topId}/${c.objectid}`)) { report.skippedParts.push(c.objectid); continue; }
      walk(c.path || path, c.objectid, mul(c.t, T), topId, depth + 1);
    }
  };
  const main = strFromU8(files[start]);
  const build = main.match(/<build\b[^>]*>([\s\S]*?)<\/build>/)?.[1] || '';
  const ir = /<item\b([^>]*)\/?>/g; let it;
  while ((it = ir.exec(build))) {
    if (attr(it[1], 'printable') === '0') { report.skippedItems++; continue; }
    report.items++;
    walk(attr(it[1], 'p:path') || start, attr(it[1], 'objectid'), parseT(attr(it[1], 'transform')), attr(it[1], 'objectid'), 0);
  }
  if (!out.length) throw new Error('no printable triangles');
  return { positions: Float32Array.from(out), report };
}

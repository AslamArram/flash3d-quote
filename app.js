// Flash3D quote page: upload, choose how the model sits on the plate, material and colour, price, WhatsApp order.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { ThreeMFLoader } from 'three/addons/loaders/3MFLoader.js';
import { CONFIG } from './config.js?v=17';
import { buildOverrides, gramsFromUsage, orderPrice, orderText } from './slicer-settings.js?v=17';
import { mergedPositions, orient, toBinarySTL, turn, faceDown, placementText } from './placement.js?v=17';
import { read3mf } from './threemf.js?v=17';

const CURA_URL = 'https://cdn.jsdelivr.net/npm/@toybox-labs/cura-wasm@1.5.4/dist/es.js';
const $ = (id) => document.getElementById(id);
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const DEBUG = new URLSearchParams(location.search).has('debug');
const BED = CONFIG.slicer.bed || { x: 0, y: 0, z: 0 };

let quote = null;          // last finished price, for the current position only
let model = null;          // { fileName, pos (file coordinates) }
let q = new THREE.Quaternion();
let token = 0;             // newest slicing request; older results are thrown away

$('testBanner').hidden = !CONFIG.testMode;
document.querySelectorAll('.cur').forEach((e) => (e.textContent = CONFIG.currency));
$('maxMB').textContent = CONFIG.maxFileMB;
for (const [name, fee] of Object.entries(CONFIG.shipping)) $('gov').append(new Option(`${name} (${fee} ${CONFIG.currency})`, name));

// ---------- material and colour ----------
const MATS = CONFIG.materials || { PLA: { pricePerGram: CONFIG.pricePerGram, densityGPerCm3: CONFIG.densityGPerCm3, colors: [] } };
const priced = (m) => m.pricePerGram > 0 && m.densityGPerCm3 > 0;
for (const [name, m] of Object.entries(MATS)) {
  const o = new Option(priced(m) ? name : `${name} (السعر قريبًا)`, name); o.disabled = !priced(m); $('material').append(o);
}
function fillColors() {
  const m = MATS[$('material').value]; $('color').innerHTML = '';
  for (const c of m.colors || []) { const [en, ar] = Array.isArray(c) ? c : [c, c]; $('color').append(new Option(ar, en)); }
  const none = !(m.colors && m.colors.length);
  $('color').hidden = none; $('colorText').hidden = !none;
}
fillColors();
$('material').addEventListener('change', () => { fillColors(); quote && render(); });
// WhatsApp gets his own English name (which roll) with the Arabic name the customer saw.
const chosenColor = () => {
  if ($('color').hidden) return $('colorText').value.trim();
  const o = $('color').selectedOptions[0]; return o ? `${o.value} (${o.textContent})` : '';
};

function showError(msg, err) { $('error').textContent = msg + (DEBUG && err ? ` [${err.name}: ${err.message}]` : ''); $('error').hidden = !msg; }

// ---------- file input ----------
const drop = $('drop');
['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', (e) => e.dataTransfer.files[0] && handle(e.dataTransfer.files[0]));
$('file').addEventListener('change', (e) => e.target.files[0] && handle(e.target.files[0]));

async function handle(file) {
  showError(''); quote = null; model = null;
  ['result', 'orderBox', 'sent', 'place'].forEach((id) => ($(id).hidden = true));
  const ext = file.name.split('.').pop().toLowerCase();
  if (!['stl', 'obj', '3mf'].includes(ext)) return showError('نوع الملف غير مدعوم. استخدم STL أو OBJ أو 3MF.');
  if (file.size > CONFIG.maxFileMB * 1024 * 1024) return showError(`الملف أكبر من ${CONFIG.maxFileMB} ميجا.`);
  $('fileInfo').textContent = `${file.name} • ${(file.size / 1024 / 1024).toFixed(1)} ميجا`;
  try {
    const buf = await file.arrayBuffer();
    let pos;
    if (ext === '3mf') {
      try { pos = read3mf(buf).positions; }                       // slicer projects (Orca/Bambu/Prusa) and plain 3MF
      catch (e) { console.warn('3MF reader:', e); pos = mergedPositions(parseModel(buf, ext)); } // fall back to three's loader
    } else pos = mergedPositions(parseModel(buf, ext));
    if (!(pos.length >= 9)) throw new Error('empty model');
    model = { fileName: file.name, pos };
  } catch (e) { console.error(e); return showError('تعذّر قراءة الملف. جرّب تصديره من برنامج التصميم أو السلايسر كملف STL ثم ارفعه.', e); }
  q = new THREE.Quaternion();
  $('place').hidden = false;
  placed();
}

function parseModel(buf, ext) {
  if (ext === 'stl') return new THREE.Mesh(new STLLoader().parse(buf));
  if (ext === 'obj') return new OBJLoader().parse(new TextDecoder().decode(buf));
  return new ThreeMFLoader().parse(buf);
}

// ---------- position on the plate ----------
document.querySelectorAll('[data-turn]').forEach((b) => b.addEventListener('click', () => {
  if (!model) return; const [axis, deg] = b.dataset.turn.split(':'); q = turn(q, axis, +deg); placed();
}));
$('reset').addEventListener('click', () => { if (!model) return; q = new THREE.Quaternion(); placed(); });

// Every change of position: redraw now, and work the price out again from the new position.
function placed() {
  const o = orient(model.pos, q);
  model.oriented = o;
  const fits = !BED.x || (Math.min(o.size.x, o.size.y) <= Math.min(BED.x, BED.y) && Math.max(o.size.x, o.size.y) <= Math.max(BED.x, BED.y) && o.size.z <= BED.z);
  $('fit').hidden = fits;
  $('placeText').textContent = placementText(q).replace('وضع المجسم: ', '');
  draw(o);
  reprice(o);
}

// ---------- price (always from the position on screen) ----------
let CuraWASM, timer;
function reprice(o) {
  const my = ++token; quote = null;
  $('order').querySelector('button').disabled = true;
  if (!$('result').hidden) $('result').classList.add('stale');
  $('progress').hidden = false; setProgress(2);
  clearTimeout(timer);
  timer = setTimeout(async () => {
    try {
      if (!CuraWASM) ({ CuraWASM } = await import(CURA_URL));
      const slicer = new CuraWASM({ overrides: buildOverrides(CONFIG.slicer), transfer: true });
      slicer.on('progress', (p) => my === token && setProgress(p));
      let meta;
      try { ({ metadata: meta } = await slicer.slice(toBinarySTL(o.pos), 'stl')); } finally { slicer.destroy(); }
      if (my !== token) return; // the customer moved it again meanwhile
      if (!(meta.filamentUsage > 0)) throw new Error('zero volume');
      quote = { fileName: model.fileName, mm3: meta.filamentUsage, hours: meta.printTime / 3600, dims: o.size, placement: placementText(q) };
      render();
    } catch (e) {
      if (my !== token) return;
      console.error(e); showError('تعذّر حساب الوزن لهذا الملف. أرسله لنا على واتساب وسنحسبه يدويًا.', e);
    } finally { if (my === token) $('progress').hidden = true; }
  }, 400);
}
function setProgress(p) { $('progress').firstElementChild.style.width = `${Math.max(2, Math.min(100, p))}%`; }

function render() {
  if (!quote) return;
  const qty = Math.max(1, parseInt($('qty').value, 10) || 1);
  const ship = CONFIG.shipping[$('gov').value] ?? 0;
  const material = $('material').value, m = MATS[material];
  quote.grams = gramsFromUsage(quote.mm3, m.densityGPerCm3) * (CONFIG.gramsCorrection ?? 1);
  const { each, sub, minApplied } = orderPrice(quote.grams, quote.hours, qty, { ...CONFIG, pricePerGram: m.pricePerGram });
  Object.assign(quote, { qty, each, sub, ship, total: sub + ship, gov: $('gov').value, material });
  $('matNote').textContent = material;
  $('grams').textContent = quote.grams.toFixed(1);
  $('each').textContent = fmt(each);
  $('dims').textContent = `${fmt(quote.dims.x)}×${fmt(quote.dims.y)}×${fmt(quote.dims.z)}`;
  $('sub').textContent = `${fmt(sub)} ${CONFIG.currency}`;
  const mo = CONFIG.minimumOrder;
  const perPiece = mo.per === 'piece' || (mo.per === 'split' && minApplied && qty > 1 && sub === mo.price * qty);
  $('minNote').textContent = perPiece
    ? `الحد الأدنى ${mo.price} ${CONFIG.currency} لكل قطعة أقل من ${mo.underGrams} جرام.`
    : `الحد الأدنى للطلب ${mo.price} ${CONFIG.currency} للطلبات أقل من ${mo.underGrams} جرام.`;
  $('minNote').hidden = !minApplied;
  $('ship').textContent = `${fmt(ship)} ${CONFIG.currency}`;
  $('total').textContent = `${fmt(sub + ship)} ${CONFIG.currency}`;
  $('result').hidden = false; $('result').classList.remove('stale'); $('orderBox').hidden = false;
  $('order').querySelector('button').disabled = false;
}
$('qty').addEventListener('input', () => quote && render());
$('gov').addEventListener('change', () => quote && render());

// ---------- 3D view: model on the plate ----------
let renderer, scene, camera, controls, mesh, plate, glFailed = false;
const world = new THREE.Group(); world.rotation.x = -Math.PI / 2; // file Z-up -> screen Y-up
function setupViewer(box) {
  if (renderer || glFailed) return !!renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true }); }
  catch (e) { console.warn('3D preview unavailable', e); glFailed = true; return false; }
  renderer.setPixelRatio(window.devicePixelRatio);
  box.append(renderer.domElement);
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x111111);
  camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100000);
  controls = new OrbitControls(camera, renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x333333, 2));
  const d = new THREE.DirectionalLight(0xffffff, 1.5); d.position.set(1, 3, 2); scene.add(d);
  scene.add(world);
  // Tap (not drag) on a face: that face goes down on the plate.
  let down = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!down || !mesh || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
    const r = renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    const hit = ray.intersectObject(mesh)[0];
    if (hit && hit.face) { q = faceDown(q, hit.face.normal); placed(); }
  });
  const loop = () => { requestAnimationFrame(loop); controls.update(); renderer.render(scene, camera); };
  loop();
  new ResizeObserver(() => { const w = box.clientWidth, h = box.clientHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }).observe(box);
  return true;
}
let framedFor = null;
function draw(o) {
  const box = $('viewer'); box.hidden = false;
  if (!setupViewer(box)) { box.hidden = true; $('tapHint').hidden = true; return; }
  $('tapHint').hidden = false;
  if (mesh) { world.remove(mesh); mesh.geometry.dispose(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(o.pos, 3)); g.computeVertexNormals();
  mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xffd400, roughness: 0.6 }));
  world.add(mesh);
  // Plate: the printer's real size when known, else just around the model.
  const px = BED.x || Math.max(o.size.x, o.size.y) * 1.6, py = BED.y || px;
  if (!plate) {
    plate = new THREE.Group();
    const base = new THREE.Mesh(new THREE.PlaneGeometry(px, py), new THREE.MeshStandardMaterial({ color: 0x2a2a2a }));
    base.position.z = -0.2; plate.add(base);
    const grid = new THREE.GridHelper(Math.max(px, py), Math.round(Math.max(px, py) / 20), 0x555555, 0x3a3a3a);
    grid.rotation.x = Math.PI / 2; plate.add(grid);
    world.add(plate);
  }
  // Frame the camera on the model (once per file), not the whole plate.
  if (framedFor !== model) {
    framedFor = model;
    const r = Math.max(o.size.x, o.size.y, o.size.z, 20);
    camera.position.set(r * 1.3, r * 1.1, r * 1.5); controls.target.set(0, o.size.z / 3, 0);
  }
}

// ---------- order ----------
let lastSend = 0;
$('order').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!quote) return showError('انتظر حتى ينتهي حساب السعر للوضع الجديد.');
  const f = new FormData(e.target);
  if (f.get('website')) return;
  if (Date.now() - lastSend < 30000) return showError('تم إرسال طلب منذ لحظات. انتظر قليلًا.');
  const data = {
    name: f.get('name').trim(), phone: f.get('phone').trim(), color: chosenColor(), notes: f.get('notes').trim(), material: quote.material,
    fileName: quote.fileName, grams: +quote.grams.toFixed(1), qty: quote.qty, total: quote.total,
    shipping: quote.ship, governorate: quote.gov, placement: quote.placement,
  };
  lastSend = Date.now();
  const url = `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(orderText(data, CONFIG))}`;
  $('sent').innerHTML = 'اضغط إرسال في واتساب، ثم أرسل ملف المجسم في نفس المحادثة. <a id="waLink" target="_blank" rel="noopener">افتح واتساب</a>';
  $('waLink').href = url; $('sent').hidden = false;
  if (!window.open(url, '_blank')) location.href = url;
});

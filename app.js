import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { ThreeMFLoader } from 'three/addons/loaders/3MFLoader.js';
import { CONFIG } from './config.js';
import { buildOverrides, gramsFromUsage, priceFor } from './slicer-settings.js';

const CURA_URL = 'https://cdn.jsdelivr.net/npm/@toybox-labs/cura-wasm@1.5.4/dist/es.js';
const $ = (id) => document.getElementById(id);
const fmt = (n) => Math.round(n).toLocaleString('en-US');
let quote = null;

$('maxMB').textContent = CONFIG.maxFileMB;
$('testBanner').hidden = !CONFIG.testMode;
document.querySelectorAll('.cur').forEach((e) => (e.textContent = CONFIG.currency));
for (const [name, fee] of Object.entries(CONFIG.shipping)) {
  $('gov').append(new Option(`${name} (${fee} ${CONFIG.currency})`, name));
}

// ---------- file input ----------
const drop = $('drop');
['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', (e) => e.dataTransfer.files[0] && handle(e.dataTransfer.files[0]));
$('file').addEventListener('change', (e) => e.target.files[0] && handle(e.target.files[0]));

const DEBUG = new URLSearchParams(location.search).has('debug');
function showError(msg, err) { $('error').textContent = msg + (DEBUG && err ? ` [${err.name}: ${err.message}]` : ''); $('error').hidden = !msg; }

async function handle(file) {
  showError('');
  $('result').hidden = true; $('orderBox').hidden = true; $('sent').hidden = true;
  const ext = file.name.split('.').pop().toLowerCase();
  if (!['stl', 'obj', '3mf'].includes(ext)) return showError('نوع الملف غير مدعوم. استخدم STL أو OBJ أو 3MF.');
  if (file.size > CONFIG.maxFileMB * 1024 * 1024) return showError(`الملف أكبر من ${CONFIG.maxFileMB} ميجا.`);
  $('fileInfo').textContent = `${file.name} • ${(file.size / 1024 / 1024).toFixed(1)} ميجا`;
  const buf = await file.arrayBuffer();
  let dims;
  try { dims = preview(buf.slice(0), ext); } catch (e) { console.error(e); return showError('تعذّر قراءة الملف. تأكد أنه ملف مجسم سليم.', e); }
  try {
    const usage = await slice(buf.slice(0), ext);
    const grams = gramsFromUsage(usage.filamentUsage, CONFIG.densityGPerCm3) * (CONFIG.gramsCorrection ?? 1);
    if (!(grams > 0)) throw new Error('zero volume');
    quote = { fileName: file.name, ext, grams, hours: usage.printTime / 3600, dims };
    render();
  } catch (e) {
    console.error(e);
    showError('تعذّر حساب الوزن لهذا الملف. أرسله لنا على واتساب وسنحسبه يدويًا.', e);
  } finally { $('progress').hidden = true; }
}

// ---------- 3D preview ----------
let renderer, scene, camera, controls, mesh, glFailed = false;
function parseModel(buf, ext) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffd400, roughness: 0.6 });
  let obj;
  if (ext === 'stl') obj = new THREE.Mesh(new STLLoader().parse(buf), mat);
  else if (ext === 'obj') obj = new OBJLoader().parse(new TextDecoder().decode(buf));
  else obj = new ThreeMFLoader().parse(buf);
  obj.traverse((o) => { if (o.isMesh) o.material = mat; });
  return obj;
}
function setupViewer(box) {
  if (renderer || glFailed) return !!renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true });
  } catch (e) { console.warn('3D preview unavailable', e); glFailed = true; return false; }
  renderer.setPixelRatio(window.devicePixelRatio);
  box.append(renderer.domElement);
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x111111);
  camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100000);
  controls = new OrbitControls(camera, renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x333333, 2));
  const d = new THREE.DirectionalLight(0xffffff, 1.5); d.position.set(1, 2, 3); scene.add(d);
  const loop = () => { requestAnimationFrame(loop); controls.update(); renderer.render(scene, camera); };
  loop();
  new ResizeObserver(() => { const w = box.clientWidth, h = box.clientHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }).observe(box);
  return true;
}
function preview(buf, ext) {
  const obj = parseModel(buf, ext);
  // Size in the file's own axes (Z = height when printed as drawn).
  obj.updateMatrixWorld(true);
  const raw = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
  const dims = { x: raw.x, y: raw.y, z: raw.z };
  if (!(dims.x > 0 || dims.y > 0 || dims.z > 0)) throw new Error('empty model');
  const box = $('viewer'); box.hidden = false;
  if (!setupViewer(box)) { box.hidden = true; return dims; }
  if (mesh) scene.remove(mesh);
  mesh = obj;
  // Files are Z-up; show them standing.
  mesh.rotation.x = -Math.PI / 2;
  scene.add(mesh);
  const bb = new THREE.Box3().setFromObject(mesh);
  const size = bb.getSize(new THREE.Vector3()), center = bb.getCenter(new THREE.Vector3());
  mesh.position.sub(center);
  const r = Math.max(size.x, size.y, size.z) || 1;
  camera.position.set(r * 1.2, r * 0.9, r * 1.4); controls.target.set(0, 0, 0);
  return dims;
}

// ---------- slicing ----------
let CuraWASM;
async function slice(buf, ext) {
  $('progress').hidden = false; setProgress(2);
  if (!CuraWASM) ({ CuraWASM } = await import(CURA_URL));
  const slicer = new CuraWASM({ overrides: buildOverrides(CONFIG.slicer), transfer: true });
  slicer.on('progress', (p) => setProgress(p));
  try {
    const { metadata } = await slicer.slice(buf, ext);
    return metadata;
  } finally { slicer.destroy(); }
}
function setProgress(p) { $('progress').firstElementChild.style.width = `${Math.max(2, Math.min(100, p))}%`; }

// ---------- price ----------
function render() {
  const qty = Math.max(1, parseInt($('qty').value, 10) || 1);
  const ship = CONFIG.shipping[$('gov').value] ?? 0;
  const each = priceFor(quote.grams, quote.hours, 1, CONFIG);
  const sub = priceFor(quote.grams, quote.hours, qty, CONFIG);
  Object.assign(quote, { qty, each, sub, ship, total: sub + ship, gov: $('gov').value });
  $('grams').textContent = quote.grams.toFixed(1);
  $('each').textContent = fmt(each);
  $('dims').textContent = `${fmt(quote.dims.x)}×${fmt(quote.dims.y)}×${fmt(quote.dims.z)}`;
  $('sub').textContent = `${fmt(sub)} ${CONFIG.currency}`;
  $('ship').textContent = `${fmt(ship)} ${CONFIG.currency}`;
  $('total').textContent = `${fmt(sub + ship)} ${CONFIG.currency}`;
  $('result').hidden = false; $('orderBox').hidden = false;
}
$('qty').addEventListener('input', () => quote && render());
$('gov').addEventListener('change', () => quote && render());

// ---------- order ----------
let lastSend = 0;
$('order').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  if (f.get('website')) return; // bot trap
  if (Date.now() - lastSend < 30000) return showError('تم إرسال طلب منذ لحظات. انتظر قليلًا.');
  const data = {
    name: f.get('name').trim(), phone: f.get('phone').trim(), color: f.get('color').trim(), notes: f.get('notes').trim(),
    fileName: quote.fileName, grams: +quote.grams.toFixed(1), dims: `${fmt(quote.dims.x)}x${fmt(quote.dims.y)}x${fmt(quote.dims.z)}`,
    qty: quote.qty, each: quote.each, shipping: quote.ship, total: quote.total, governorate: quote.gov,
    test: !!CONFIG.testMode,
  };
  const btn = e.target.querySelector('button'); btn.disabled = true;
  try {
    if (CONFIG.quoteEndpoint) {
      await fetch(CONFIG.quoteEndpoint, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(data) });
    }
    lastSend = Date.now();
    if (CONFIG.whatsappNumber) {
      const msg = `طلب طباعة من Flash3D\nالملف: ${data.fileName}\nالوزن: ${data.grams} جرام\nالعدد: ${data.qty}\nاللون: ${data.color || '-'}\nالإجمالي: ${data.total} ج.م (شامل شحن ${data.shipping})\nالاسم: ${data.name}\nالموبايل: ${data.phone}\nالمحافظة: ${data.governorate}${data.notes ? `\nملاحظات: ${data.notes}` : ''}\n\nسأرسل ملف المجسم في هذه المحادثة.`;
      const url = `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(msg)}`;
      $('sent').innerHTML = 'اضغط إرسال في واتساب، ثم أرسل ملف المجسم في نفس المحادثة. <a id="waLink" target="_blank" rel="noopener">افتح واتساب</a>';
      $('waLink').href = url;
      $('sent').hidden = false;
      if (!window.open(url, '_blank')) location.href = url;
    } else {
      $('sent').textContent = CONFIG.quoteEndpoint ? 'تم استلام طلبك. سنتواصل معك قريبًا.' : 'نسخة تجريبية: الطلب لم يُرسل.';
      $('sent').hidden = false;
    }
  } catch (err) {
    console.error(err); showError('تعذّر إرسال الطلب. حاول مرة أخرى.');
  } finally { btn.disabled = false; }
});

// node tests/order-text.test.mjs : checks the shipping menu order and WhatsApp text for each option.
import assert from 'node:assert/strict';
import { CONFIG } from '../config.js';
import { orderText, priceFor } from '../slicer-settings.js';

const names = Object.keys(CONFIG.shipping);
assert.deepEqual(names, ['بدون شحن', 'القاهرة', 'محافظة أخرى']);
assert.deepEqual(Object.values(CONFIG.shipping), [0, 90, 135]);
assert.equal(CONFIG.noShippingOption, names[0]);

const sub = priceFor(3.4, 0, 1, CONFIG); // 3.4 g -> 11
for (const gov of names) {
  const ship = CONFIG.shipping[gov];
  const d = { fileName: 'cube20.stl', grams: 3.4, qty: 1, color: '', total: sub + ship, shipping: ship,
    name: 'تجربة', phone: '01000000000', governorate: gov, notes: '' };
  const t = orderText(d, CONFIG);
  console.log(`--- ${gov}: total ${sub + ship}\n${t}\n`);
  if (gov === CONFIG.noShippingOption) {
    assert.match(t, /\(بدون شحن\)/); assert.doesNotMatch(t, /شامل شحن/);
    assert.match(t, /المحافظة: \(اكتب محافظتك هنا\)/);
  } else {
    assert.match(t, new RegExp(`شامل شحن ${ship}\\)`)); assert.match(t, new RegExp(`المحافظة: ${gov}`));
  }
}
console.log('order text OK');

// Minimum order (Dec 27): under 15 g (shown weight x qty) -> 50; from 15 g -> 3 per gram.
import { orderPrice } from '../slicer-settings.js';
const cases = [
  [3.4, 1, 50, true], [14.94, 1, 50, true], [14.96, 1, 45, false], [15, 1, 45, false],
  [16, 1, 48, false], [7.4, 2, 50, true], [7.5, 2, 46, false], [5, 3, 45, false],
];
for (const [g, q, want, minW] of cases) {
  const r = orderPrice(g, 0, q, CONFIG);
  assert.equal(r.sub, want, `${g} g x${q}`); assert.equal(r.minApplied, minW, `${g} g x${q} min`);
}
console.log('minimum order OK');

// Trial page extras: material and placement lines appear only when given.
const extra = orderText({ fileName: 'a.stl', grams: 5, qty: 1, color: 'أسود', total: 50, shipping: 0, name: 'x', phone: '0',
  governorate: CONFIG.noShippingOption, notes: '', material: 'PLA', placement: 'وضع المجسم: كما في الملف بدون تدوير' }, CONFIG);
assert.match(extra, /الخامة: PLA\nاللون: أسود/); assert.match(extra, /الوزن: 5 جرام\nوضع المجسم/);
assert.equal(CONFIG.materials.PLA.pricePerGram, 3);
// Minimum never lowers a price (PETG 4/g, TPU 6/g).
const P = (mat, g) => orderPrice(g, 0, 1, { ...CONFIG, pricePerGram: CONFIG.materials[mat].pricePerGram });
assert.equal(P('PETG', 14).sub, 56); assert.equal(P('PETG', 14).minApplied, false);
assert.equal(P('TPU', 14).sub, 84); assert.equal(P('PETG', 5).sub, 50); assert.equal(P('TPU', 8).sub, 50);
assert.equal(P('PLA', 14.9).sub, 50); assert.equal(P('PLA', 16.8).sub, 51);
console.log('trial extras OK');

// Both ways the minimum can apply to copies (his answer decides which is live).
const both = (per, g, q) => orderPrice(g, 0, q, { ...CONFIG, minimumOrder: { ...CONFIG.minimumOrder, per } });
for (const per of ['piece', 'order']) {           // one copy: same either way, tile = total
  const r = both(per, 5.2, 1); assert.equal(r.each, 50); assert.equal(r.sub, 50); assert.ok(r.minApplied);
  const big = both(per, 19.2, 1); assert.equal(big.each, 58); assert.equal(big.sub, 58); assert.ok(!big.minApplied);
}
let r = both('piece', 5.2, 3); assert.equal(r.each, 50); assert.equal(r.sub, 150);
r = both('order', 5.2, 3); assert.equal(r.each, 16); assert.equal(r.sub, 48); assert.ok(!r.minApplied); // 15.6 g total
r = both('order', 5.2, 2); assert.equal(r.sub, 50); assert.ok(r.minApplied);                          // 10.4 g total
r = both('piece', 14.9, 1); assert.equal(r.each, 50); r = both('piece', 15, 2); assert.equal(r.each, 45); assert.equal(r.sub, 90);
console.log('per-piece / per-order minimum OK');

// Split by print time: cutoff unset acts as whole-order; set, slow models pay per copy.
const sp = (cut, g, hrs, q) => orderPrice(g, hrs, q, { ...CONFIG, minimumOrder: { ...CONFIG.minimumOrder, per: 'split', minutesPerGramCutoff: cut } });
r = sp(null, 3.1, 41.4 / 60, 3); assert.equal(r.sub, 50);           // 9.3 g total, whole-order
r = sp(8, 3.1, 41.4 / 60, 3); assert.equal(r.sub, 150); assert.equal(r.each, 50); // 13.2 min/g >= 8: per copy
r = sp(8, 5.3, 15.7 / 60, 3); assert.equal(r.sub, 48);             // 3.0 min/g: quick, 15.9 g total, no minimum
r = sp(8, 5.3, 15.7 / 60, 2); assert.equal(r.sub, 50);             // 10.6 g total, once per order
r = sp(8, 5.3, 15.7 / 60, 1); assert.equal(r.each, 50); assert.equal(r.sub, 50);
console.log('split by print time OK');

// Live config (cut-off 3.5 min/g): Little Green Belt 11.6 g in 45 min (3.9 min/g) is detailed, 20 mm cube 3.4 g in 10.5 min is not.
assert.equal(CONFIG.minimumOrder.minutesPerGramCutoff, 3.5);
r = orderPrice(11.6, 45 / 60, 3, CONFIG); assert.equal(r.sub, 150); assert.equal(r.each, 50); assert.equal(r.per, 'piece');
r = orderPrice(11.6, 45 / 60, 1, CONFIG); assert.equal(r.sub, 50);
r = orderPrice(3.4, 10.5 / 60, 3, CONFIG); assert.equal(r.sub, 50); assert.equal(r.each, 11); assert.equal(r.per, 'order');
r = orderPrice(3.4, 10.5 / 60, 1, CONFIG); assert.equal(r.each, 50); assert.equal(r.sub, 50);
console.log('live cut-off OK');

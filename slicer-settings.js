// Turns the page's slicer settings into CuraEngine overrides.
// CuraEngine does not work out dependent settings the way the Cura app does,
// so values like infill_line_distance are computed here.

// Lines per infill cell, as the Cura app uses for infill_line_distance.
const PATTERN_FACTOR = {
  grid: 2, lines: 1, zigzag: 1, triangles: 3, trihexagon: 3, cubic: 3,
  cubicsubdiv: 3, tetrahedral: 2, quarter_cubic: 2, concentric: 1,
  cross: 1, cross_3d: 1, gyroid: 1, lightning: 1,
};

export function infillLineDistance(lineWidth, percent, pattern) {
  if (!percent || percent <= 0) return 0;
  const factor = PATTERN_FACTOR[pattern] ?? 1;
  return (lineWidth * 100 / percent) * factor;
}

export function buildOverrides(s) {
  const lw = String(s.lineWidth);
  const g = (key, value) => ({ key, value: String(value) });
  const e0 = (key, value) => ({ key, value: String(value), scope: 'e0' });
  const list = [
    g('layer_height', s.layerHeight),
    g('layer_height_0', s.firstLayerHeight),
    g('infill_sparse_thickness', s.layerHeight),
    g('wall_line_count', s.wallCount),
    g('top_layers', s.topLayers),
    g('bottom_layers', s.bottomLayers),
    g('initial_bottom_layers', s.bottomLayers),
    g('infill_sparse_density', s.infillPercent),
    g('infill_pattern', s.infillPattern),
    g('infill_line_distance', infillLineDistance(s.lineWidth, s.infillPercent, s.infillPattern)),
    g('wall_line_width_0', lw), g('wall_line_width_x', lw), g('skin_line_width', lw),
    g('infill_line_width', lw), g('skirt_brim_line_width', lw), g('support_line_width', lw),
    g('adhesion_type', s.adhesion),
    g('skirt_line_count', s.skirtLoops ?? 1),
    g('support_enable', s.supports ? 'true' : 'false'),
    g('support_angle', 90 - (s.supportThresholdDeg ?? 40)),
    g('support_structure', s.supportType === 'tree' ? 'tree' : 'normal'),
    // Support spacing is derived in the Cura app; zigzag support = 1 line per cell.
    g('support_infill_rate', s.supportInfillPercent ?? 15),
    g('support_line_distance', infillLineDistance(s.lineWidth, s.supportInfillPercent ?? 15, 'zigzag')),
    g('support_initial_layer_line_distance', infillLineDistance(s.lineWidth, s.supportInfillPercent ?? 15, 'zigzag')),
    g('center_object', 'true'),
    // Large build volume so quoting never fails on size; size is checked separately.
    g('machine_width', 2000), g('machine_depth', 2000), g('machine_height', 2000),
    g('material_diameter', s.filamentDiameter),
    e0('material_diameter', s.filamentDiameter),
    e0('machine_nozzle_size', s.nozzle),
  ];
  return list;
}

// CuraEngine metadata.filamentUsage is in mm3 (checked: a 20 mm cube at 100% infill gives ~8000).
export function gramsFromUsage(mm3, density) {
  return (mm3 / 1000) * density;
}

export function priceFor(grams, hours, qty, cfg) {
  const each = Math.max(cfg.minimumPrice || 0, grams * cfg.pricePerGram + hours * (cfg.pricePerHour || 0));
  return Math.ceil(each) * qty;
}

// WhatsApp order text. With the no-shipping option the total says "بدون شحن"
// and the customer is asked to write their governorate (Aslam's pick, Dec 27).
export function orderText(d, cfg) {
  const noShip = d.governorate === cfg.noShippingOption;
  const totalLine = noShip
    ? `الإجمالي: ${d.total} ${cfg.currency} (بدون شحن)`
    : `الإجمالي: ${d.total} ${cfg.currency} (شامل شحن ${d.shipping})`;
  const govLine = noShip ? 'المحافظة: (اكتب محافظتك هنا)' : `المحافظة: ${d.governorate}`;
  return [
    'طلب طباعة من Flash3D',
    `الملف: ${d.fileName}`,
    `الوزن: ${d.grams} جرام`,
    ...(d.placement ? [d.placement] : []),
    `العدد: ${d.qty}`,
    ...(d.material ? [`الخامة: ${d.material}`] : []),
    `اللون: ${d.color || '-'}`,
    totalLine,
    `الاسم: ${d.name}`,
    `الموبايل: ${d.phone}`,
    govLine,
    ...(d.notes ? [`ملاحظات: ${d.notes}`] : []),
    '',
    'سأرسل ملف المجسم في هذه المحادثة.',
  ].join('\n');
}

// Print price with the minimum charge (Aslam, Dec 27: "minmum charge is 50 pound for any model less than 15 gm").
// cfg.minimumOrder.per decides how it applies to several copies:
//   'piece': every copy under 15 g pays at least 50 (tile shows 50, total = 50 x copies).
//   'order': the whole order pays at least 50 when its total weight is under 15 g.
// Weights compared are the ones the page shows (per piece, 1 decimal). The minimum never lowers a price.
export function orderPrice(grams, hours, qty, cfg) {
  const gramsShown = +grams.toFixed(1);
  const m = cfg.minimumOrder || {};
  const normalEach = priceFor(grams, hours, 1, cfg);
  let each = normalEach, sub = priceFor(grams, hours, qty, cfg), minApplied = false;
  const totalGrams = Math.round(gramsShown * qty * 10) / 10;
  // 'split' (Aslam's pick, Dec 27): slow, detailed models (print minutes per gram at or above
  // m.minutesPerGramCutoff) pay the minimum per copy; quick ones once per order. Cutoff unset = 'order'.
  let per = m.per || 'order';
  if (per === 'split') {
    const mpg = grams > 0 ? (hours * 60) / grams : 0;
    per = m.minutesPerGramCutoff > 0 && mpg >= m.minutesPerGramCutoff ? 'piece' : 'order';
  }
  if (m.price && per === 'piece') {
    if (gramsShown < m.underGrams && normalEach < m.price) { each = m.price; sub = m.price * qty; minApplied = true; }
  } else if (m.price && totalGrams < m.underGrams && sub < m.price) {
    sub = m.price; minApplied = true;
    if (qty === 1) each = m.price;
  }
  return { each, sub, minApplied, totalGrams, per };
}

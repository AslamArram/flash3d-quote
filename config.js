// Flash3D quote page settings. Change values here; the page reads them on load.
export const CONFIG = {
  // Shows the "test version" banner. Turn off once quotes match real prints.
  testMode: false, // live since Dec 23 (his "Go live")

  // Price rule (Aslam, Dec 23): 3 EGP per gram of PLA. No hourly rate or minimum for now.
  pricePerGram: 3,
  pricePerHour: 0,
  minimumPrice: 0,
  // Minimum order (Aslam, Dec 27): when the whole order weighs under 15 g, the print price is 50.
  // From 15 g up the normal 3 EGP per gram applies (his pick "Only under 15 g": 15 g = 45). Shipping on top.
  // The weight compared is the one shown on the page (per piece, 1 decimal) times the quantity.
  // per: 'piece', 'order' or 'split'. Aslam picked 'split' (Dec 27): detailed (slow) models pay 50 per copy,
  // quick ones 50 once per order. Cut-off 3.5 min per gram (his "Yes, detailed" for Little Green Belt, 3.9 on
  // the page; plain cubes about 3.0). Times are the page's own (slicer built-in speeds), not his Orca times.
  minimumOrder: { price: 50, underGrams: 15, per: 'split', minutesPerGramCutoff: 3.5 },
  currency: 'ج.م',

  // Materials for the trial page (Aslam, Dec 27: "Select main Material : PLA , PETG and TPU,
  // then the color of each we use"). Prices per gram are his (PLA 3, PETG 4, TPU 6).
  // Densities: PLA 1.24 as before; PETG 1.27 (Prusament PETG datasheet); TPU 1.20 (Bambu TPU 95A datasheet;
  // Polymaker PolyFlex TPU95 lists 1.20-1.24). The 15% grams correction was only checked on his PLA prints.
  // colors: [his English name (sent in WhatsApp), Arabic name (shown)]. Draft list from his orders sheet,
  // not yet confirmed by him. A material with no price shows as "price coming soon" and can't be picked.
  materials: {
    PLA: { pricePerGram: 3, densityGPerCm3: 1.24, colors: [
      ['White', 'أبيض'], ['Black', 'أسود'], ['Silver', 'فضي'], ['Red', 'أحمر'], ['Blue-Pepsi', 'أزرق بيبسي'],
      ['Creamy beige', 'بيج كريمي'], ['Telemagenta', 'ماجنتا'], ['Yellow', 'أصفر'], ['Orange-Red', 'برتقالي محمر'],
      ['Grass green', 'أخضر عشبي'], ['Dark grey', 'رمادي غامق'], ['Gold', 'ذهبي'],
    ] },
    PETG: { pricePerGram: 4, densityGPerCm3: 1.27, colors: [['Black', 'أسود']] },
    TPU: { pricePerGram: 6, densityGPerCm3: 1.20, colors: [['Black', 'أسود']] },
  },

  // PLA density used to turn sliced volume (mm3) into grams.
  densityGPerCm3: 1.24,

  // Calibration: Aslam's check (Dec 23) found the page ~15% heavier than Orca on his models,
  // so sliced grams are divided by 1.15. Recheck after any settings change.
  gramsCorrection: 1 / 1.15,

  // Shipping (store settings, Dec 20): Cairo 90, everywhere else 135.
  // "بدون شحن" (Aslam's yes, Dec 27): 0, first in the menu and selected by default.
  // The menu follows this order.
  shipping: { 'بدون شحن': 0, 'القاهرة': 90, 'محافظة أخرى': 135 },
  // The option above that means no shipping: the WhatsApp text says so and asks for the governorate.
  noShippingOption: 'بدون شحن',

  // Where quotes are sent (Apps Script web app URL). Empty = not wired yet.
  quoteEndpoint: '',

  // WhatsApp number in international form, digits only (e.g. 2010...). Empty = button hidden.
  whatsappNumber: '201028761980', // 01028761980, store footer (his pick Dec 23)

  // Largest file a customer can drop, in MB.
  maxFileMB: 50,

  // Printer and process settings passed to the Cura engine.
  // From Aslam's Orca preset "FPX FP02 0.6 nozzle" (his answers, Dec 23).
  // First layer 0.3 mm, skirt 2 loops, Normal (auto) supports, threshold 35 deg (his answers).
  // Not asked yet: build volume, filament density.
  slicer: {
    placeholder: false,
    printer: 'FPX FP02',
    layerHeight: 0.24,
    firstLayerHeight: 0.3,
    lineWidth: 0.6,
    nozzle: 0.6,
    wallCount: 2,
    topLayers: 3,
    bottomLayers: 3,
    infillPercent: 15,
    infillPattern: 'cubic',
    // Grams come from sliced volume, so filament diameter does not change the weight.
    filamentDiameter: 1.75,
    supports: true,
    supportType: 'normal', // Orca 'Normal (auto)' (his answer)
    supportInfillPercent: 15,
    // Orca threshold angle is measured from horizontal; Cura's support_angle from vertical (90 - 35).
    supportThresholdDeg: 35,
    adhesion: 'skirt',
    skirtLoops: 2,
    // Printer build volume in mm (used to draw the plate and warn when a model is too big). 0 = not set.
    // Aslam (Dec 27): "size on elegoo neptune 4 max" = 420 x 420 x 480 per Elegoo's product page.
    bed: { x: 420, y: 420, z: 480 },
  },
};

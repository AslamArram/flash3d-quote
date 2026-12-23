// Flash3D quote page settings. Change values here; the page reads them on load.
export const CONFIG = {
  // Shows the "test version" banner. Turn off once quotes match real prints.
  testMode: true,

  // Price rule (Aslam, Dec 23): 3 EGP per gram of PLA. No hourly rate or minimum for now.
  pricePerGram: 3,
  pricePerHour: 0,
  minimumPrice: 0,
  currency: 'ج.م',

  // PLA density used to turn sliced volume (mm3) into grams.
  densityGPerCm3: 1.24,

  // Shipping (store settings, Dec 20): Cairo 90, everywhere else 135.
  shipping: { 'القاهرة': 90, 'محافظة أخرى': 135 },

  // Where quotes are sent (Apps Script web app URL). Empty = not wired yet.
  quoteEndpoint: '',

  // WhatsApp number in international form, digits only (e.g. 2010...). Empty = button hidden.
  whatsappNumber: '',

  // Largest file a customer can drop, in MB.
  maxFileMB: 50,

  // Printer and process settings passed to the Cura engine.
  // From Aslam's Orca preset "FPX FP02 0.6 nozzle" (his answers, Dec 23).
  // Not asked yet: first layer height (set = layer height), skirt loops (Cura default 1),
  // support overhang angle (Cura default 50 deg), build volume.
  slicer: {
    placeholder: false,
    printer: 'FPX FP02',
    layerHeight: 0.24,
    firstLayerHeight: 0.24,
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
    supportInfillPercent: 15,
    adhesion: 'skirt',
    // Printer build volume in mm (used to warn when a model is too big). 0 = not set.
    bed: { x: 0, y: 0, z: 0 },
  },
};

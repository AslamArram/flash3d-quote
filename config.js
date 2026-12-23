// Flash3D quote page settings. Change values here; the page reads them on load.
export const CONFIG = {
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
  // PLACEHOLDERS until Aslam's Orca printer/process presets arrive. Do not treat as his settings.
  slicer: {
    placeholder: true,
    layerHeight: 0.2,
    firstLayerHeight: 0.2,
    lineWidth: 0.4,
    nozzle: 0.4,
    wallCount: 2,
    topLayers: 4,
    bottomLayers: 3,
    infillPercent: 15,
    infillPattern: 'grid',
    filamentDiameter: 1.75,
    supports: false,
    adhesion: 'none',
    // Printer build volume in mm (used to warn when a model is too big).
    bed: { x: 0, y: 0, z: 0 },
  },
};

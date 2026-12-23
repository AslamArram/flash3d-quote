# Flash3D instant quote page

A customer drops an STL, OBJ or 3MF file, the page slices it in the browser with CuraEngine (WebAssembly), and shows the PLA weight and the price in EGP plus shipping.

- `config.js`: price per gram, shipping, WhatsApp number, quote endpoint, slicer settings.
- `slicer-settings.js`: turns the settings into CuraEngine overrides (CuraEngine does not derive dependent settings such as infill line distance).
- `app.js`: preview (three.js), slicing, price, order form.
- `tests/slice.test.mjs`: node check on a 20 mm cube.

Slicer settings in `config.js` are placeholders until the real printer/process presets are copied in.

The slicing engine is [cura-wasm](https://github.com/Cloud-CNC/cura-wasm) (CuraEngine, AGPL-3.0), loaded unmodified from jsDelivr.

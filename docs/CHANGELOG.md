# Changelog
## 2026-12-27
- Minimum charge split by print time, live (Aslam's pick 2 and "Yes, detailed" for Little Green Belt): models under 15 g taking 3.5 min per gram or more (page's own timing) pay at least 50 for each copy; quicker ones pay 50 once per order. Worked out again after each turn. Note says which applies. Cache v=18.
- 3MF reader (threemf.js) for slicer projects (Orca/Bambu/Prusa): parts kept in other files of the package (p:path), component and build transforms, units; leaves out negative parts, modifiers, support blockers/enforcers and printable="0" items. Falls back to three's loader. Error message now suggests exporting an STL. Live on Aslam's "Yes, put the fix live". Cache v=17. Tests: tests/threemf.test.mjs.
- Minimum charge (Aslam: "minmum charge is 50 pound for any model less than 15 gm"): one copy of a model under 15 g now shows 50 in the piece tile too, not only the total. Several copies keep the whole-order rule until his print-time split is ready (setting minimumOrder.per). Cache v=16.
- Live (Aslam's "Put it live", 10:01 PM): plate turning, material menu (PLA 3 / PETG 4 / TPU 6) and colour menu replace the old page. Old page kept at /classic/ (noindex) and in commit 1822a26; to roll back, copy classic/index.html and classic/app.js back to the root and fix their ../ paths. Cache v=15.
- 50 EGP minimum now only raises a price, never lowers it (matters for PETG/TPU; PLA prices unchanged).
- Trial page: material menu PLA 3 / PETG 4 / TPU 6 EGP per gram (Aslam's prices), colour menu per material in Arabic, WhatsApp gets his English colour name plus the Arabic one and the material. Densities: PETG 1.27 (Prusament datasheet), TPU 1.20 (Bambu TPU 95A datasheet). Colour list is a draft he hasn't confirmed.
- Trial page /preview/ (not live, not linked): model shown on a 420 x 420 mm plate (Elegoo Neptune 4 Max, Aslam's answer); customer turns it with buttons (90° around X, Y, Z, reset) or taps a face to put it down. Weight and price are worked out again from the chosen position; the order button waits until that finishes. WhatsApp text gets a line with the turns (fixed X, then Y, then Z). Live page unchanged. Tests: tests/placement.test.mjs (T shape 13.8 g as drawn, 5.6 g flipped).
- Minimum order (Aslam's rule and pick "Only under 15 g"): when the whole order weighs under 15 g (shown per-piece weight x quantity), the print price is 50 ج.م; from 15 g the normal 3 per gram applies (15 g = 45). Shipping on top. A short note shows under the price when it applies; WhatsApp total uses the same number. Cache bump to v=12.
- Added "بدون شحن" (0 ج.م) to the governorate menu, first and selected by default (Aslam's yes). القاهرة 90 and محافظة أخرى 135 unchanged.
- WhatsApp order text: with "بدون شحن" the total says "(بدون شحن)" and the customer is asked to write their governorate. Text built by orderText() in slicer-settings.js, tested in tests/order-text.test.mjs.
- Cache bump to v=11, and config.js / slicer-settings.js imports now carry ?v=11 so returning visitors get the new files.

## 2026-12-23
- First version: upload, 3D preview, in-browser slicing, price at 3 EGP per gram, shipping Cairo 90 / other 135, order form (endpoint and WhatsApp not wired yet). Slicer settings are placeholders.
- Quoting keeps working when the browser has no 3D preview (WebGL). `?debug` shows error details.
- Live test on GitHub Pages: 20 mm cube = 3.3 g, 11 EGP, total 101 EGP with Cairo shipping (stand-in settings).
- Fixed sideways scroll on phones (hidden bot-trap field).
- Slicer settings now from Aslam's Orca preset FPX FP02 0.6 nozzle: 0.24 mm layers, 0.6 mm lines, 2 walls, 3 top / 3 bottom, 15% cubic, auto supports, skirt. Supports add grams (overhang test shape: 6.0 g without, 15.9 g with).
- 20 mm cube now 3.9 g. Still in test mode (banner) until checked against real prints.
- Added from Aslam's answers: first layer 0.3 mm, skirt 2 loops, Normal (auto) supports, threshold 35 deg (Cura support_angle 55). Cube 3.9 g; overhang shape 5.9 g / 15.8 g with supports.
- Calibration: page ~15% heavier than Orca on his models (his check, Dec 23); grams now divided by 1.15 (gramsCorrection in config.js). 20 mm cube now ~3.4 g.
- WhatsApp button: orders open WhatsApp to 01028761980 with the quote filled in.
- Order button opens WhatsApp (falls back to the same tab if pop-ups are blocked), message includes phone and notes, and asks the customer to send the model file there. Quotes are not saved to the sheet (his choice: WhatsApp is enough).
- Live (his "Go live", Dec 23): test banner off, search engines allowed.

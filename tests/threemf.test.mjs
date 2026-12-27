// node tests/threemf.test.mjs : 3MF reader on small made-up files (plain and slicer-project style).
import assert from 'node:assert/strict';
import { zipSync, strToU8 } from 'three/addons/libs/fflate.module.js';
import { read3mf } from '../threemf.js';

const cubeMesh = (s) => {
  const v = [[0,0,0],[s,0,0],[s,s,0],[0,s,0],[0,0,s],[s,0,s],[s,s,s],[0,s,s]];
  const f = [[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]];
  return `<mesh><vertices>${v.map(([x,y,z]) => `<vertex x="${x}" y="${y}" z="${z}"/>`).join('')}</vertices>` +
    `<triangles>${f.map(([a,b,c]) => `<triangle v1="${a}" v2="${b}" v3="${c}"/>`).join('')}</triangles></mesh>`;
};
const NS = 'xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06"';
const rels = '<Relationships><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>';
const pack = (files) => zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)]))).buffer;
const bounds = (p) => { const mn = [1e9,1e9,1e9], mx = [-1e9,-1e9,-1e9]; for (let i = 0; i < p.length; i++) { mn[i%3] = Math.min(mn[i%3], p[i]); mx[i%3] = Math.max(mx[i%3], p[i]); } return { mn, mx }; };

// 1. Plain 3MF: one 10 mm cube, build item moved up 5 mm.
let r = read3mf(pack({
  '_rels/.rels': rels,
  '3D/3dmodel.model': `<model unit="millimeter" ${NS}><resources><object id="1" type="model">${cubeMesh(10)}</object></resources>` +
    `<build><item objectid="1" transform="1 0 0 0 1 0 0 0 1 0 0 5"/></build></model>`,
}));
assert.equal(r.positions.length / 9, 12);
assert.deepEqual(bounds(r.positions).mn.map(Math.round), [0, 0, 5]);
console.log('plain 3MF OK');

// 2. Slicer project: object 4 = components in a second file (scaled cube, moved cube, negative-part cube),
//    a second item not printable, units in cm for the parts file.
r = read3mf(pack({
  '_rels/.rels': rels,
  '3D/3dmodel.model': `<model unit="millimeter" ${NS} requiredextensions="p"><resources>
    <object id="4" type="model"><components>
      <component p:path="/3D/Objects/parts.model" objectid="1" transform="2 0 0 0 2 0 0 0 2 0 0 0"/>
      <component p:path="/3D/Objects/parts.model" objectid="2" transform="1 0 0 0 1 0 0 0 1 30 0 0"/>
      <component p:path="/3D/Objects/parts.model" objectid="3" transform="1 0 0 0 1 0 0 0 1 100 0 0"/>
    </components></object>
    <object id="5" type="model"><components><component p:path="/3D/Objects/parts.model" objectid="1"/></components></object>
  </resources><build>
    <item objectid="4" transform="1 0 0 0 1 0 0 0 1 0 0 0" printable="1"/>
    <item objectid="5" transform="1 0 0 0 1 0 0 0 1 500 0 0" printable="0"/>
  </build></model>`,
  '3D/Objects/parts.model': `<model unit="centimeter" ${NS}><resources>
    <object id="1" type="model">${cubeMesh(1)}</object>
    <object id="2" type="model">${cubeMesh(1)}</object>
    <object id="3" type="model">${cubeMesh(1)}</object>
  </resources><build/></model>`,
  'Metadata/model_settings.config': `<config><object id="4"><part id="1" subtype="normal_part"/><part id="2" subtype="normal_part"/>
    <part id="3" subtype="negative_part"/></object></config>`,
}));
assert.equal(r.positions.length / 9, 24, 'two solid parts, negative part left out');
assert.deepEqual(r.report.skippedParts, ['3']); assert.equal(r.report.skippedItems, 1);
const b = bounds(r.positions);
assert.deepEqual(b.mn.map(Math.round), [0, 0, 0]);
assert.deepEqual(b.mx.map(Math.round), [40, 20, 20], '1 cm cube scaled x2 = 20 mm; second cube at x 30-40');
console.log('project 3MF OK');

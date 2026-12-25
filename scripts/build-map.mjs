// Draws the map of Africa once, so the page needs no map library or tile server.
// Run: npm install --no-save d3-geo topojson-client world-atlas && node scripts/build-map.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { geoAzimuthalEqualArea, geoPath } from 'd3-geo';
import { feature, merge } from 'topojson-client';
import { COUNTRIES } from '../js/countries.js';

const NUMERIC = { DZA: '012', AGO: '024', BEN: '204', BWA: '072', BFA: '854', BDI: '108', CPV: '132', CMR: '120', CAF: '140', TCD: '148', COM: '174', COG: '178', COD: '180', CIV: '384', DJI: '262', EGY: '818', GNQ: '226', ERI: '232', SWZ: '748', ETH: '231', GAB: '266', GMB: '270', GHA: '288', GIN: '324', GNB: '624', KEN: '404', LSO: '426', LBR: '430', LBY: '434', MDG: '450', MWI: '454', MLI: '466', MRT: '478', MUS: '480', MAR: '504', MOZ: '508', NAM: '516', NER: '562', NGA: '566', RWA: '646', STP: '678', SEN: '686', SYC: '690', SLE: '694', SOM: '706', ZAF: '710', SSD: '728', SDN: '729', TZA: '834', TGO: '768', TUN: '788', UGA: '800', ZMB: '894', ZWE: '716' };
// Too small to see or tap at this scale, so each also gets a dot
const SMALL = ['CPV', 'COM', 'MUS', 'STP', 'SYC'];
// Natural Earth draws Somaliland on its own. The UN counts it as part of Somalia, and so do the figures.
const SOMALIA = ['Somalia', 'Somaliland'];
// Drawn without figures: none of the sources reports Western Sahara
const NO_FIGURES = ['W. Sahara'];

const atlas = JSON.parse(await readFile(createRequire(import.meta.url).resolve('world-atlas/countries-50m.json')));
const shapes = feature(atlas, atlas.objects.countries).features;
const own = Object.fromEntries(COUNTRIES.map(({ code }) => [code, shapes.find((shape) => shape.id === NUMERIC[code])]));
own.SOM = { type: 'Feature', geometry: merge(atlas, atlas.objects.countries.geometries.filter((shape) => SOMALIA.includes(shape.properties.name))) };
// South Africa's Prince Edward Islands sit far to the south and would leave the lower fifth of the map empty
own.ZAF = { ...own.ZAF, geometry: { ...own.ZAF.geometry, coordinates: own.ZAF.geometry.coordinates.filter(([ring]) => ring[0][1] > -40) } };
const others = shapes.filter((shape) => NO_FIGURES.includes(shape.properties.name));

const WIDTH = 760;
const projection = geoAzimuthalEqualArea().rotate([-17, -2]).fitWidth(WIDTH, { type: 'FeatureCollection', features: Object.values(own) });
const path = geoPath(projection).digits(1);
const [, [, bottom]] = path.bounds({ type: 'FeatureCollection', features: Object.values(own) });
const point = ({ lon, lat }) => projection([lon, lat]).map((n) => Math.round(n));

const missing = Object.keys(own).filter((code) => !own[code]);
if (missing.length) throw new Error(`No shape for ${missing}`);
await writeFile(new URL('../data/map.json', import.meta.url), `${JSON.stringify({
  width: WIDTH,
  height: Math.ceil(bottom),
  countries: Object.fromEntries(Object.entries(own).map(([code, shape]) => [code, path(shape)])),
  dots: Object.fromEntries(COUNTRIES.filter(({ code }) => SMALL.includes(code)).map((country) => [country.code, point(country)])),
  others: others.map((shape) => ({ name: shape.properties.name, d: path(shape) })),
})}\n`);
console.log(others.map((shape) => shape.properties.name), WIDTH, Math.ceil(bottom));

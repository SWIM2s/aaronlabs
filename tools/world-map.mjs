// Draws the map for the learning page: site/weltkarte/karte.json. Only needed again to change the map itself.
// The shapes come from Natural Earth (public domain), through the world-atlas package.
// Run in an empty folder outside this repository:
//   npm install world-atlas@2 topojson-client@3 topojson-simplify@3 d3-geo@3 d3-geo-projection@4 i18n-iso-countries@7 polygon-clipping@0.15
//   node <repository>/tools/world-map.mjs <repository>/site/weltkarte
import {createRequire} from 'node:module';
import {readFileSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const need = createRequire(process.cwd() + '/');
const load = name => import(pathToFileURL(need.resolve(name)));
const {feature, merge} = await load('topojson-client');
const {presimplify, simplify, sphericalTriangleArea} = await load('topojson-simplify');
const {geoPath, geoArea, geoCentroid} = await load('d3-geo');
const {geoWinkel3} = await load('d3-geo-projection');
const iso = need('i18n-iso-countries');
const clip = need('polygon-clipping');

const folder = process.argv[2];
// Only what the page asks. Everything else is drawn as a neutral area
const order = new Function(readFileSync(folder + '/laender.js', 'utf8') + ';return Object.keys(DINGE)')();

const world = JSON.parse(readFileSync(need.resolve('world-atlas/countries-50m.json')));
const small = simplify(presimplify(world, sphericalTriangleArea), 2.2e-7);

// Winkel tripel, the projection of many school atlases. Turned by 11 degrees, so the edge of the map runs through the Bering
// Strait and neither Russia nor the Pacific island states are cut in two
const projection = geoWinkel3().rotate([-11, 0]).scale(7200).translate([0, 0]).precision(.3);
const draw = geoPath(projection).digits(0);
const round = Math.round;
// Whole numbers and steps from point to point, which makes the file much smaller
function short(path) {
  let x = 0, y = 0, out = '';
  for (const ring of path.split('Z')) {
    if (!ring) continue;
    const at = ring.slice(1).split('L').map(p => p.split(',').map(Number));
    let line = `m${at[0][0] - x} ${at[0][1] - y}l`, [px, py] = at[0], n = 0;
    for (const [qx, qy] of at.slice(1)) {
      if (qx === px && qy === py) continue;
      line += `${n++ && qx >= px ? ' ' : ''}${qx - px}${qy >= py ? ' ' : ''}${qy - py}`;
      [px, py] = [qx, qy];
    }
    if (n > 1) { out += line + 'z'; [x, y] = at[0]; }
  }
  return out;
}

const special = {Kosovo: 'XKX', 'N. Cyprus': 'CYP', Somaliland: 'SOM', Taiwan: 'TWN'};
const code = g => special[g.properties.name] || (g.properties.name.startsWith('Ashmore') ? '' : iso.numericToAlpha3(g.id || '')) || '';

// Collects the pieces of each country, so that divided shapes can be joined
const pieces = {};
for (const g of small.objects.countries.geometries) {
  const polygons = g.type === 'Polygon' ? [g.arcs] : g.arcs || [];
  for (const arcs of polygons) {
    const shape = {type: 'Polygon', arcs};
    let id = code(g) || 'x-' + g.properties.name;
    if (id === 'RUS') {
      // The file counts Crimea as Russian. Under international law, and for Germany, it belongs to Ukraine
      const [lon, lat] = geoCentroid(feature(small, shape));
      if (lon > 32 && lon < 37 && lat > 44 && lat < 46.5) id = 'UKR';
    }
    // Two separate areas, and Western Sahara as a third
    if (id === 'PSE') id = geoCentroid(feature(small, shape))[0] < 34.8 ? 'g-gaza' : 'g-west';
    if (id === 'ESH') id = 'g-sahara';
    // French Guiana is a part of France, but on another continent
    if (id === 'FRA' && geoCentroid(feature(small, shape))[0] < -40) id = 'x-guf';
    (pieces[id] ||= []).push(shape);
  }
}

// Points for what the shapes do not show, or where the middle of the shape would be wrong: [longitude, latitude]
const points = {TUV: [179.2, -8.52], KIR: [173, 1.42], FSM: [158.2, 6.9], MHL: [171.2, 7.1], SYC: [55.45, -4.68], MDV: [73.5, 4.17],
  RUS: [42, 56], ISR: [34.9, 30.9], TJK: [71, 38.6], HRV: [16.4, 45.5], SOM: [45.5, 4.5], VNM: [108.2, 13.6],
  'o-atlantik': [-35, 27], 'o-pazifik': [-140, 2], 'o-pazifik-2': [168, 30], 'o-indik': [78, -22], 'o-arktis': [5, 84], 'o-suedpolar': [60, -63]};
// Far-away parts that should not count when the page zooms to a country
const near = {KIR: ([x]) => x > 170, NOR: ([, y]) => y < 72, RUS: ([x]) => x > 0};

// Areas of another country that are easy to touch. They count for it, but keep a colour of their own
const belongs = {GRL: 'DNK', FRO: 'DNK', PRI: 'USA', NCL: 'FRA', FLK: 'GBR', ALA: 'FIN', HKG: 'CHN', MAC: 'CHN', ATA: 'c-antarktis', 'x-guf': 'FRA'};
// The continent, where the country says nothing or something else
const continent = {nordamerika: ['GRL', 'PRI', 'VIR', 'AIA', 'CYM', 'BMU', 'VGB', 'TCA', 'MSR', 'SPM', 'MAF', 'BLM', 'SXM', 'ABW', 'CUW'],
  suedamerika: ['x-guf', 'FLK'], ozeanien: ['NCL', 'PYF', 'GUM', 'MNP', 'ASM', 'NIU', 'COK', 'WLF', 'NFK'], europa: ['FRO', 'ALA', 'IMN', 'JEY', 'GGY'], asien: ['HKG', 'MAC'], antarktis: ['ATA']};
const of = id => Object.keys(continent).find(c => continent[c].includes(id)) || '';

// The file gives Morocco everything it controls in Western Sahara. The border is the line at 27° 40' north
const shapeOf = Object.fromEntries(Object.entries(pieces).map(([id, shapes]) => [id, merge(small, shapes)]));
const south = [[[-20, 10], [-8.6, 10], [-8.6, 27.6667], [-20, 27.6667], [-20, 10]]];
// Spherical shapes run the other way round than the ones the clipping returns
const turned = polygons => ({type: 'MultiPolygon', coordinates: polygons.map(p => p.map(ring => [...ring].reverse()))});
const morocco = shapeOf.MAR.coordinates;
shapeOf['g-sahara'] = turned(clip.union(shapeOf['g-sahara'].coordinates, clip.intersection(morocco, south)));
shapeOf.MAR = turned(clip.difference(morocco, south));

const land = [], dinge = {};
for (const [id, geometry] of Object.entries(shapeOf)) {
  const whole = {type: 'Feature', geometry};
  const path = draw(whole);
  if (path && short(path).length > 12) land.push([order.includes(id) ? id : belongs[id] || '', short(path), ...order.includes(id) ? [] : [of(id)]]);
  if (!order.includes(id)) continue;
  const parts = whole.geometry.coordinates.map(c => ({type: 'Polygon', coordinates: c})).map(p => ({p, area: geoArea(p)})).sort((a, b) => b.area - a.area);
  const main = parts.filter(({p, area}) => area > parts[0].area * .05 && (!near[id] || near[id](geoCentroid(p))));
  const box = geoPath(projection).bounds({type: 'GeometryCollection', geometries: (main.length ? main : parts.slice(0, 1)).map(x => x.p)}).flat();
  const at = projection(points[id] || geoCentroid(parts[0].p));
  dinge[id] = [...at, ...box].map(round);
}
for (const id in points) if (!dinge[id]) { const [x, y] = projection(points[id]); dinge[id] = [x, y, x, y, x, y].map(round); }
// Russia's box would fill the whole map, so Europe's lessons only look at its western part
const [ux, uy] = projection([58, 50]); dinge.RUS[4] = round(ux);

const missing = order.filter(id => !id.startsWith('c-') && !dinge[id]);
if (missing.length) throw new Error('No place on the map for ' + missing);
// The Ural: east of it, Russia belongs to Asia
const ural = [80, 74, 69, 66, 62, 58, 54, 50, 46, 40].map(lat => projection([lat > 70 ? 67 : 60, lat]).map(round));
const box = draw.bounds({type: 'Sphere'}).flat().map(round);
writeFileSync(folder + '/karte.json', JSON.stringify({box, ural, land, dinge}) + '\n');
console.log(land.length, 'shapes,', Object.keys(dinge).length, 'places, box', box, 'without a name:', Object.keys(pieces).filter(i => !order.includes(i)).join(', '));

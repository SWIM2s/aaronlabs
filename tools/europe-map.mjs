// Draws the land for the map on the travel page: site/travels/europe.json. Only needed again to change the map itself, not for new trips.
// The shapes come from Natural Earth (public domain), through the world-atlas package.
// Run in an empty folder outside this repository:
//   npm install world-atlas@2 topojson-client@3 topojson-simplify@3 d3-geo@3
//   node <repository>/tools/europe-map.mjs <repository>/site/travels/europe.json
import {createRequire} from 'node:module';
import {readFileSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const need = createRequire(process.cwd() + '/');
const load = name => import(pathToFileURL(need.resolve(name)));
const {feature} = await load('topojson-client');
const {presimplify, simplify, sphericalTriangleArea} = await load('topojson-simplify');
const {geoAzimuthalEqualArea, geoPath} = await load('d3-geo');

// The page places its dots with the same projection: centre, scale and formula are repeated in site/travels/map.js
const centre = [4, 46], scale = 2000, area = {left: -900, top: -760, right: 760, bottom: 760};

const world = JSON.parse(readFileSync(need.resolve('world-atlas/countries-50m.json')));
const small = simplify(presimplify(world, sphericalTriangleArea), 5e-7);
const projection = geoAzimuthalEqualArea().rotate(centre.map(d => -d)).scale(scale).translate([0, 0]).precision(.3)
  .clipExtent([[area.left, area.top], [area.right, area.bottom]]);
const draw = geoPath(projection).digits(1);

const countries = feature(small, small.objects.countries).features
  .map(f => ({name: f.properties.name, path: draw(f)})).filter(c => c.path);
writeFileSync(process.argv[2], JSON.stringify({area, countries}) + '\n');
console.log(`${countries.length} countries:`, countries.map(c => c.name).join(', '));

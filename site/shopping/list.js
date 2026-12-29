// The thinking part of the shopping list, without the page: reads what someone typed and works out what to buy.
// Needs dishes.js. tools/check-dishes.mjs tests both.

/** "Süßkartoffeln!" becomes "susskartoffeln" */
const plain = text => String(text).toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
/** Takes off endings, so that "Tomate", "Tomaten" and "tomatoes", "tomato" are the same word */
const SPECIAL = { peppers: 'peppers', beeren: 'beeren' };   // not the spice, and not beer
const stem = word => { if (word in SPECIAL) return word; while (word.length > 3 && /(e[srn]|[sne])$/.test(word)) word = word.replace(/(e[srn]|[sne])$/, ''); return word; };
const words = text => plain(text).split(' ').filter(Boolean).map(stem);
/** What a thing or dish is called in the saved list */
const idOf = name => words(name).join(' ').slice(0, 60).trim();

// ---------- What it knows ----------
const things = new Map(), book = new Map(), aliases = new Map();   // aliases: stemmed words -> what they mean
const addAlias = (name, to) => { const key = words(name).join(' '); if (!aliases.has(key)) aliases.set(key, to); };
const aisleNames = Object.keys(AISLES);
// Dishes first: if a dish and a thing share a word, someone who types it means the dish
for (const row of DISHES.trim().split('\n')) {
  const [name, others, parts] = row.split('|');
  const dish = { name, serves: 2, parts };
  book.set(idOf(name), dish);
  [name, ...others.split(',')].filter(Boolean).forEach(n => addAlias(n, { dish: name }));
}
aisleNames.forEach((aisle, place) => AISLES[aisle].trim().split('\n').forEach(row => {
  const [first, others = ''] = row.split('|'), home = first[0] === '*', name = first.replace('*', '');
  things.set(idOf(name), { name, place, home });
  [name, ...others.split(',')].filter(Boolean).forEach(n => addAlias(n, { thing: name }));
}));

// ---------- Amounts ----------
const UNITS = { g: 'g gramm gram grams gr', kg: 'kg kilo kilos kilogramm kilogram', ml: 'ml milliliter', l: 'l liter litre litres liters', cl: 'cl', tbsp: 'tbsp el essloffel tablespoon tablespoons', tsp: 'tsp tl teeloffel teaspoon teaspoons',
  pack: 'pack packs packet packets packung packungen packchen pck pkg bag bags beutel', tin: 'tin tins can cans dose dosen', jar: 'jar jars glas glaser', bottle: 'bottle bottles flasche flaschen', bunch: 'bunch bunches bund',
  clove: 'clove cloves zehe zehen', slice: 'slice slices scheibe scheiben', cup: 'cup cups tasse tassen', pinch: 'pinch pinches prise prisen', '': 'x piece pieces stuck stk st' };
const unitOf = new Map(Object.entries(UNITS).flatMap(([unit, all]) => all.split(' ').map(w => [w, unit])));
const LARGE = { kg: ['g', 1000], l: ['ml', 1000], cl: ['ml', 10] };
const COUNT = { a: 1, an: 1, ein: 1, eine: 1, einen: 1, one: 1, two: 2, zwei: 2, three: 3, drei: 3, four: 4, vier: 4, five: 5, funf: 5, six: 6, sechs: 6, dozen: 12, dutzend: 12, half: .5, halbe: .5, halben: .5 };
const PLURAL = { pack: 'packs', tin: 'tins', jar: 'jars', bottle: 'bottles', bunch: 'bunches', clove: 'cloves', slice: 'slices', cup: 'cups', pinch: 'pinches' };

/** Adds up amounts, unit by unit: {g: 500} and {g: 200, tin: 1} */
const plus = (a, b, times = 1) => { const sum = { ...a }; for (const u in b) sum[u] = (sum[u] || 0) + b[u] * times; return sum; };
/** An amount as someone buys it: nobody buys 183 g or half an onion */
function tidy(n, unit) {
  n = Number(n.toFixed(4));   // 0,1 + 0,2 is a little more than 0,3 for a computer
  if (unit === 'g' || unit === 'ml') { const step = n < 50 ? 5 : 10; return Math.ceil(n / step) * step; }
  return Math.ceil(n);
}
function amount(sum) {
  const show = n => n.toLocaleString('de-DE', { maximumFractionDigits: 2 });
  return Object.entries(sum).filter(([u, n]) => u in UNITS && n > 0).map(([u, n]) => {
    n = tidy(n, u);
    if (u === 'g' && n >= 1000) return show(n / 1000) + ' kg';
    if (u === 'ml' && n >= 1000) return show(n / 1000) + ' l';
    return show(n) + (u ? ' ' + (n === 1 ? u : PLURAL[u] || u) : '');
  }).join(' + ');
}

// ---------- Reading ----------
const SPLIT = new Set('and und mit with plus dazu then dann sowie'.split(' '));
const FILLER = new Set(('i we want to eat have cook make would like d ll some the of my our please need buy also maybe for on at in this week next today tonight tomorrow dinner lunch monday tuesday wednesday thursday friday saturday sunday weekend '
  + 'ich wir will wollen mochte mochten hatte hatten gern gerne essen kochen machen etwas der die das den dem am im fur von bitte brauche brauchen kaufen noch auch vielleicht heute morgen abend abends mittag mittags diese woche montag dienstag mittwoch donnerstag freitag samstag sonntag wochenende es gibt soll a an ein eine einen something s paar few couple mon tue wed thu fri sat sun mo di mi do fr sa so fresh frisch frische frischer frisches bio organic').split(' '));
const idle = word => word.split(' ').every(w => FILLER.has(w));
// Words in recipes that do not change what to buy
const RECIPE = new Set(('fresh dried chopped diced sliced grated large small medium ripe finely peeled crushed optional taste extra organic frisch frische frischer frisches getrocknet gehackt gehackte gewurfelt gerieben geriebener gross grosse grosser klein kleine kleiner mittelgross mittelgrosse reif reife fein bio etwas nach geschmack ca about zum braten type virgin nativ evtl wenig beaten verquirlt ingredients zutaten').split(' '));

/** The longest name that starts at this word, or null */
function nameAt(tokens, from, own) {
  for (let n = Math.min(7, tokens.length - from); n > 0; n--) {
    const key = tokens.slice(from, from + n).map(t => t.stem).join(' ');
    if (own.has(key)) return { dish: own.get(key).name, n };
    if (aliases.has(key)) return { ...aliases.get(key), n };
  }
  return null;
}

/**
 * Reads what someone typed. own: the dishes people entered themselves, by id. recipe: these are the ingredients of one dish.
 * Gives {meals: [{name, serves}], buy: [{name, sum}], unknown: [{text, serves, sum, meals, buy}]}.
 * In "unknown", meals and buy hold the part that it did understand.
 */
function read(text, own = new Map(), recipe = false) {
  const out = { meals: [], buy: [], unknown: [] };
  const lines = String(text).replace(/[½¼¾]/g, c => ({ '½': ' 1/2', '¼': ' 1/4', '¾': ' 3/4' })[c])
    .replace(/\b(?:(\d+)[ \t]+)?(\d+)\/(\d+)\b/g, (all, whole, a, b) => b > 0 ? Number(whole || 0) + a / b : all)
    // "für zwei", "eine Person"
    .replace(/(^|\s)(for|für)\s+(\p{L}+)(?!\p{L})/giu, (all, gap, word, n) => COUNT[plain(n)] > 1 ? `${gap}${word} ${COUNT[plain(n)]}` : all)
    .replace(/(\p{L}+)(?=\s+(?:people|persons?|personen|leute)(?!\p{L}))/giu, word => COUNT[plain(word)] ?? word)
    // The point after "Pck." does not end a sentence
    .replace(/(\p{L}+)\./gu, (all, word) => word.length < 4 || unitOf.has(plain(word)) ? word + ' ' : all).replace(/[&+]/g, ' and ')
    .replace(/\b(\d{1,3})\.(\d{3})\b/g, '$1$2').replace(/(\d),(\d)/g, '$1.$2').replace(/\([^)]*\)/g, recipe ? ' ' : '$&')
    .replace(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)/g, '$2').split(/[,;\n•]|\.(?!\d)/);
  for (const line of lines) {
    const tokens = [...line.matchAll(/\d+(?:\.\d+)?|[^\s\d]+/g)].flatMap(m => /^\d/.test(m[0]) ? [{ raw: m[0], number: Number(m[0]), stem: m[0] }]
      : m[0].split(/[^\p{L}\p{N}\p{M}'’]+/u).filter(Boolean).map(raw => ({ raw, plain: plain(raw), stem: stem(plain(raw)) })));
    let part = [];
    const finish = () => { if (part.length) understand(part, out, recipe); part = []; };
    for (let i = 0; i < tokens.length;) {
      const t = tokens[i], before = part.at(-1);
      // "cloves" after a number is a unit, not a name
      if (before?.number !== undefined && before.unit === undefined && unitOf.has(t.plain)) { before.unit = unitOf.get(t.plain); before.raw += ' ' + t.raw; i++; continue; }
      // "a bunch of", "zwei Dosen"
      if (t.plain in COUNT && unitOf.has(tokens[i + 1]?.plain)) { part.push({ raw: t.raw, number: COUNT[t.plain] }); i++; continue; }
      const hit = t.number === undefined ? nameAt(tokens, i, own) : null;
      if (hit) { part.push({ ...hit, raw: tokens.slice(i, i + hit.n).map(x => x.raw).join(' ') }); i += hit.n; continue; }
      if (SPLIT.has(t.plain)) finish(); else part.push(t);
      i++;
    }
    finish();
  }
  return out;
}

function understand(part, out, recipe) {
  const meals = [], buy = [], odd = [];
  let number = null, serves = null, sum = {}, people = false;
  const take = () => { if (number) { const [u, f] = LARGE[number.unit] || [number.unit ?? '', 1]; sum = { [u]: number.number * f }; } number = null; const s = sum; sum = {}; return s; };
  part.forEach((t, i) => {
    if (t.dish && recipe) { odd.push(t.raw); return; }
    if (t.dish) { meals.push({ name: t.dish, serves: number && !number.unit ? number.number : null }); number = null; }
    else if (t.thing) buy.push({ name: t.thing, sum: take() });
    else if (t.number !== undefined) {
      // "for 4", "4 people"
      if (/^(for|fur)$/.test(part[i - 1]?.plain) || /^(people|person|persons|personen|leute|portionen|servings|portions)$/.test(part[i + 1]?.plain)) serves = t.number;
      else number = t;
    }
    else if (/^(people|person|persons|personen|leute|portionen|servings|portions)$/.test(t.plain)) people = true;
    else if (t.plain in COUNT && part[i + 1] && !number) { if (COUNT[t.plain] !== 1) number = { number: COUNT[t.plain] }; }
    else if (t.plain && !idle(t.plain) && !(recipe && RECIPE.has(t.plain))) odd.push(t.raw);
  });
  const limit = n => Math.min(20, Math.max(1, Math.round(n)));
  meals.forEach(m => { const n = serves ?? m.serves; m.serves = n ? limit(n) : null; });
  // "onions 3"
  if (number && buy.length === 1 && !odd.length && !Object.keys(buy[0].sum).length) buy[0].sum = take();
  if (!odd.length) {
    // "for 4" on its own belongs to the dish before it
    if (serves && !meals.length && !buy.length && out.meals.length) out.meals.at(-1).serves = limit(serves);
    out.meals.push(...meals); out.buy.push(...buy);
    return;
  }
  // All words that carry a meaning, in the order they were typed
  const said = part.filter(t => t.number === undefined && !(t.plain && (idle(t.plain) || t.plain in COUNT || (recipe && RECIPE.has(t.plain)) || /^(people|person|persons|personen|leute|portionen|servings|portions)$/.test(t.plain))));
  const name = said.map(t => t.raw).join(' ').slice(0, 60);
  const first = part.find(t => t.number !== undefined && t.unit !== undefined) || part.find(t => t.number !== undefined && t.number !== serves);
  number = first || null;
  const own = take();
  if (recipe) out.buy.push({ name, sum: own });
  else out.unknown.push({ text: name, serves: serves ? limit(serves) : null, sum: own, meals, buy });
}

/** The ingredients of a dish: [{name, sum}] */
function partsOf(dish) {
  if (typeof dish.parts === 'string') dish.parts = dish.parts.split(', ').map(p => {
    const [, n, unit, name] = /^(?:([\d.]+) (?:(g|ml|tbsp|tsp|tin|pack|jar|bunch|cloves|slices) )?)?(.+)$/.exec(p);
    return { name, sum: n ? { [unit ? unitOf.get(unit) : '']: Number(n) } : {} };
  });
  return dish.parts;
}

/** Everything to buy: meals [{name, serves}] and single things [{name, sum}] become one entry for each thing */
function collect(meals, single, own) {
  const all = new Map();
  const add = (name, sum, times, from) => {
    const id = idOf(name), known = things.get(id);
    if (!id) return;
    if (!all.has(id)) all.set(id, { id, name: known?.name ?? name, place: known?.place ?? aisleNames.length, home: !!known?.home, sum: {}, from: [], typed: false });
    const entry = all.get(id);
    entry.sum = plus(entry.sum, sum, times);
    if (!from) entry.typed = true; else if (!entry.from.includes(from)) entry.from.push(from);
  };
  for (const m of meals) {
    const dish = own.get(idOf(m.name)) || book.get(idOf(m.name));
    if (dish) for (const p of partsOf(dish)) add(p.name, p.sum, m.serves / dish.serves, m.name);
  }
  for (const s of single) add(s.name, s.sum, 1, '');
  return [...all.values()].sort((a, b) => a.place - b.place || a.name.localeCompare(b.name));
}
/** Is what was ticked still enough? After another dish it may not be */
const covers = (ticked, sum) => Object.entries(sum).every(([u, n]) => n <= (ticked[u] || 0) + 1e-6);

// Checks the shopping list: node tools/check-dishes.mjs
// Every ingredient of a dish must be a thing it knows, no two things may share a name, and typical sentences must be understood.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const at = f => readFileSync(new URL('../site/shopping/' + f, import.meta.url), 'utf8');
const box = vm.createContext({});
vm.runInContext(at('dishes.js') + at('list.js') + ';Object.assign(globalThis,{read,collect,amount,partsOf,things,book,aliases,idOf,covers,words,AISLES,DISHES})', box);
const { read, collect, amount, partsOf, things, book, idOf, covers, words, AISLES, DISHES } = box;

let wrong = 0;
const seen = new Map();
const claim = (name, who) => { const k = words(name).join(' '); if (!k) return; if (seen.has(k) && seen.get(k) !== who) { console.log(`"${name}" means both ${seen.get(k)} and ${who}`); wrong++; } seen.set(k, who); };
for (const row of [...DISHES.trim().split('\n'), ...Object.values(AISLES).flatMap(a => a.trim().split('\n'))]) {
  const [name, others = ''] = row.split('|');
  [name, ...others.split(',')].forEach(n => claim(n, name));
}
for (const dish of book.values()) for (const p of partsOf(dish)) if (!things.has(idOf(p.name)) || things.get(idOf(p.name)).name !== p.name) { console.log(`${dish.name}: "${p.name}" is not in the list of things`); wrong++; }
assert.equal(wrong, 0);

const brief = (text, recipe) => { const r = JSON.parse(JSON.stringify(read(text, new Map(), recipe))); return [r.meals.map(m => m.name + (m.serves ? ' ' + m.serves : '')).join(', '), r.buy.map(b => (amount(b.sum) + ' ' + b.name).trim()).join(', '), r.unknown.map(u => u.text).join(', ')].join(' | '); };
const cases = [
  ['lasagne, curry for 4 and milk', 'Lasagne, Chicken curry 4 | Milk | '],
  ['I want to eat lasagna on Monday and mac and cheese on Tuesday', 'Lasagne, Mac and cheese |  | '],
  ['Ich möchte Käsespätzle und Linsensuppe für 3 Personen', 'Cheese spätzle, Lentil soup 3 |  | '],
  ['500g Hackfleisch, 2 kg Kartoffeln, 1,5 l Milch', ' | 500 g Minced beef, 2 kg Potatoes, 1,5 l Milk | '],
  ['pizza with mushrooms', 'Pizza | Mushrooms | '],
  ['3 onions, two avocados, Klopapier', ' | 3 Onions, 2 Avocados, Toilet paper | '],
  ['bibimbap and rice', ' | Rice | bibimbap'],
  ['Lasagne\nfor 4', 'Lasagne 4 |  | '],
  ['2 tins of chickpeas', ' | 2 tins Chickpeas | '],
  ['a bunch of basil and an apple', ' | 1 bunch Basil, Apples | '],
  ['spaghetti carbonara for 6 people', 'Spaghetti carbonara 6 |  | '],
  ['Eier, Brot & Butter', ' | Eggs, Bread, Butter | '],
  ['goat cheese pizza', 'Pizza | Goat cheese | '],
  ['2 peppers, pepper, berries, beer', ' | 2 Bell peppers, Pepper, Frozen berries, Beer | '],
  ['1½ kg Kartoffeln, 1 1/2 l milk', ' | 1,5 kg Potatoes, 1,5 l Milk | '],
  ['Lasagne für zwei Personen, Nudelauflauf für vier, chili for two', 'Lasagne 2, Pasta bake 4, Chili con carne 2 |  | '],
  ['Schnitzel für eine Person', 'Schnitzel 1 |  | '],
  ['mac & cheese, 200g feta cheese, a dozen eggs, ein paar Bananen', 'Mac and cheese | 200 g Feta, 12 Eggs, Bananas | '],
  ['Mon: lasagne. Tue: pizza', 'Lasagne, Pizza |  | '],
  ['', ' |  | '],
];
for (const [text, wanted] of cases) assert.equal(brief(text), wanted, text);
assert.equal(brief('200 g Mehl (Type 405)\n2 EL Olivenöl\n1 Zwiebel, fein gehackt\n2-3 Knoblauchzehen\n½ Bund Petersilie\n1 Dose Tomaten\n100 g Gochujang', true),
  ' | 200 g Flour, 2 tbsp Olive oil, 1 Onions, 3 Garlic, 1 bunch Parsley, 1 tin Tomatoes, 100 g Gochujang | ');
assert.equal(brief('Zutaten:\n2 tbsp. olive oil\n1 Pck. Vanillezucker\n2 eggs, beaten', true), ' | 2 tbsp Olive oil, 1 pack Vanilla sugar, 2 Eggs | ');
const list = collect([{ name: 'Lasagne', serves: 4 }, { name: 'Chicken curry', serves: 2 }], [{ name: 'Onions', sum: { '': 1 } }], new Map());
assert.equal(amount(list.find(i => i.name === 'Onions').sum), '4');
assert.equal(amount(list.find(i => i.name === 'Minced beef').sum), '800 g');
assert.equal(covers({ g: 500 }, { g: 400 }) && !covers({ g: 500 }, { g: 600 }) && covers({}, {}), true);
console.log(`${things.size} things and ${book.size} dishes, all fine`);

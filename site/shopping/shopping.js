// The shopping list on the page: keeps it on this device, shares it through api.php, and draws it.
// What the words mean and what a dish needs is in list.js and dishes.js.
(() => {
const $ = id => document.getElementById(id), { el } = lab;
const KEEP = 'shopping', EVERY = 6000;

// ---------- The list ----------
// Entries as in api.php: {"meal:…": {v, t}}. "todo" names those that the server does not have yet.
//   meal:<id>  {n: name, s: people, o: when it was added}      item:<thing>  {n: name, a: amount}, added by hand
//   tick:<thing>  the amount that was ticked off               home:<thing>  true: a basic that has run out
//   dish:<name>  {n: name, s: people, i: [[thing, amount], …]}, entered by hand     set:people  how many people eat
let list = {}, todo = new Set(), known = false;
try { const saved = JSON.parse(localStorage.getItem(KEEP)); if (saved) { list = saved.list; todo = new Set(saved.todo); known = saved.known; } } catch {}
const store = () => { try { localStorage.setItem(KEEP, JSON.stringify({ list, todo: [...todo], known })); } catch {} };

const get = key => list[key]?.v ?? null;
const all = kind => Object.entries(list).filter(([k, e]) => k.startsWith(kind + ':') && e.v !== null).map(([k, e]) => [k.slice(kind.length + 1), e.v]);
function set(values) {
  for (const key in values) { list[key] = { v: values[key], t: Math.max(Date.now(), (list[key]?.t || 0) + 1) }; todo.add(key); }
  store(); draw(); sync();
}

let busy = false, again = false, timer;
async function sync() {
  if (busy) { again = true; return; }
  busy = true; again = false; clearTimeout(timer);
  const sent = [...todo].map(key => [key, list[key]]);
  try {
    const answer = await fetch('api.php', { cache: 'no-store', signal: AbortSignal.timeout?.(15000), ...(sent.length ? { method: 'POST', body: new URLSearchParams({ changes: JSON.stringify(Object.fromEntries(sent)) }) } : {}) });
    if (answer.status === 401) {
      // The list goes away, but what was not sent yet waits for the next time someone signs in here
      list = Object.fromEntries([...todo].map(key => [key, list[key]])); known = false;
      if (todo.size) store(); else localStorage.removeItem(KEEP);
      lab.signedIn('shopping', false);
      location.replace('/signin/?to=/shopping/'); return;
    }
    const data = await answer.json();
    if (answer.status === 400) { say(data.problem); sent.forEach(([key]) => todo.delete(key)); return; }
    if (!answer.ok) throw new Error(answer.status);
    // Something may have changed here while the answer was on its way
    for (const [key, entry] of sent) if (list[key] === entry) todo.delete(key);
    const mine = Object.fromEntries([...todo].map(key => [key, list[key]]));
    list = { ...data.list };
    for (const key in mine) if (mine[key].t >= (list[key]?.t || 0)) list[key] = mine[key]; else todo.delete(key);
    known = true; store(); lab.signedIn('shopping', true); $('offline').hidden = true; draw();
  } catch { $('offline').hidden = false; if (!known) $('wait').textContent = 'The list could not be loaded. It tries again by itself.'; }
  finally { busy = false; if (again) sync(); else if (!document.hidden) timer = setTimeout(sync, EVERY); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(timer); else sync(); });
addEventListener('online', sync);
// A second tab of this page
addEventListener('storage', e => { if (e.key === KEEP && e.newValue) { const saved = JSON.parse(e.newValue); list = saved.list; todo = new Set(saved.todo); draw(); } });

// ---------- Dishes and things ----------
const amounts = sum => Object.fromEntries(Object.entries(sum || {}).filter(([u, n]) => typeof n === 'number' && isFinite(n)));
const ownDishes = () => new Map(all('dish').map(([id, d]) => [id, { name: String(d.n), serves: Number(d.s) || 2, parts: (d.i || []).map(([name, sum]) => ({ name: String(name), sum: amounts(sum) })), own: true }]));
const dishNamed = name => ownDishes().get(idOf(name)) || book.get(idOf(name));
const meals = () => all('meal').map(([id, m]) => ({ id, name: String(m.n), serves: Number(m.s) || 2, at: Number(m.o) || 0 })).sort((a, b) => a.at - b.at);
const people = () => Number(get('set:people')) || 2;
const needed = () => collect(meals(), all('item').map(([, i]) => ({ name: String(i.n), sum: amounts(i.a) })), ownDishes()).map(i => ({ ...i, got: get('tick:' + i.id) !== null && covers(get('tick:' + i.id), i.sum) }));
const isHome = i => i.home && !i.typed && get('home:' + i.id) === null;

function add(found) {
  const values = {}, names = [];
  found.meals.forEach((m, i) => {
    values['meal:' + Math.random().toString(36).slice(2, 12)] = { n: m.name, s: m.serves || people(), o: Date.now() + i };
    names.push(m.name);
  });
  for (const b of found.buy) {
    const id = idOf(b.name); if (!id) continue;
    // Bought once and typed again: it is needed anew
    const before = values['item:' + id] || (get('tick:' + id) === null ? get('item:' + id) : null);
    values['item:' + id] = { n: b.name, a: plus(amounts(before?.a), b.sum) };
    values['tick:' + id] = null;
    names.push(b.name);
  }
  if (names.length) set(values);
  return names;
}
const say = text => { $('said').textContent = text; };
const saidAdded = names => say(names.length ? 'Added: ' + names.join(', ') + '.' : '');

$('add').addEventListener('submit', e => {
  e.preventDefault();
  const found = read($('wish').value, ownDishes());
  if (!$('wish').value.trim()) { $('wish').focus(); return; }
  const names = add(found);
  if (!names.length && !found.unknown.length) say('Please write a dish or something to buy.'); else saidAdded(names);
  $('wish').value = '';
  // Only things with an amount in front, such as "2 packs of xyz", are clearly no dish
  found.unknown.forEach(u => { if (Object.keys(u.sum).some(unit => unit)) saidAdded([...names, ...add({ meals: [], buy: [{ name: u.text, sum: u.sum }] })]); else question(u); });
  $('asking').querySelector('button')?.focus();
});
$('wish').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('add').requestSubmit(); } });

const button = (text, cls, act) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', act); return b; };

/** Something it does not know: a dish, or just one thing to buy? */
function question(u) {
  u.text = u.text[0].toUpperCase() + u.text.slice(1);
  const box = el('div', 'ask'), row = el('div', 'row'), title = el('p', '', `I don’t know “${u.text}” yet.`);
  const done = names => { box.remove(); saidAdded(names); $('wish').focus(); };
  const like = [...u.meals.map(m => m.name), ...u.buy.map(b => b.name)];
  if (like.length) row.append(button('Use ' + like.join(' and '), 'button line', () => done(add(u))));
  row.append(button('It’s a dish', 'button line', () => { box.remove(); recipe(u.text, u.serves); }),
    button('Just put it on the list', 'button line', () => done(add({ meals: [], buy: [{ name: u.text, sum: u.sum }] }))),
    button('Forget it', 'plain', () => done([])));
  box.append(title, row); $('asking').append(box);
}

/** The ingredients of a dish, new or changed. meal: the entry on the list that it is for */
function recipe(name, serves, meal) {
  document.querySelector('.ask.recipe')?.remove();
  const old = dishNamed(name), count = serves || meal?.serves || people();
  const box = el('div', 'ask recipe'), form = el('form'), field = el('textarea'), label = el('label', 'quiet', `Ingredients for ${count === 1 ? '1 person' : lab.num(count) + ' people'}, one per line. You can paste a recipe.`);
  field.id = 'parts'; field.rows = 7; field.maxLength = 4000; field.required = true; label.htmlFor = 'parts';
  if (old) field.value = partsOf(old).map(p => [amount(plus({}, p.sum, count / old.serves)), p.name].filter(Boolean).join(' ')).join('\n');
  else field.placeholder = '250 g rice\n1 cucumber\nsoy sauce';
  const row = el('div', 'row'), save = el('button', 'button', 'Save');
  const close = () => { box.remove(); $('wish').focus(); };
  row.append(save, button('Cancel', 'button soft', close));
  if (old?.own) row.append(button(book.has(idOf(name)) ? 'Use the original' : 'Delete this dish', 'plain', () => {
    const values = { ['dish:' + idOf(name)]: null };
    if (!book.has(idOf(name))) all('meal').forEach(([id, m]) => { if (idOf(m.n) === idOf(name)) values['meal:' + id] = null; });
    set(values); close();
  }));
  form.append(label, field, row);
  form.addEventListener('submit', e => {
    e.preventDefault();
    const parts = read(field.value, new Map(), true).buy.filter(p => idOf(p.name));
    if (!parts.length || !idOf(name)) { say('Please write at least one ingredient.'); return; }
    const values = { ['dish:' + idOf(name)]: { n: name, s: count, i: parts.map(p => [p.name, p.sum]) } };
    if (!meal) values['meal:' + Math.random().toString(36).slice(2, 12)] = { n: name, s: count, o: Date.now() };
    set(values); close(); say(meal ? `Saved the ingredients of ${name}.` : `Added: ${name}. I’ll remember it.`);
  });
  box.append(el('p', '', meal ? `What goes into ${name}?` : `What goes into “${name}”?`), form);
  $('asking').prepend(box); field.focus(); box.scrollIntoView({ block: 'nearest' });
}

// ---------- Drawing ----------
let drawn = '';
function draw() {
  if (!known) return;
  $('wait').hidden = true; $('plan').hidden = false;
  const now = JSON.stringify([Object.keys(list).sort().map(k => [k, list[k].v])]);
  if (now === drawn) return;
  drawn = now;
  const focus = document.activeElement?.id;
  drawMeals(); drawThings(); drawKnown();
  if (focus && document.activeElement?.id !== focus) $(focus)?.focus({ preventScroll: true });
}

function drawMeals() {
  $('meals').replaceChildren(...meals().map(m => {
    const steps = el('div', 'steps'), out = el('output', '', m.serves === 1 ? '1 person' : lab.num(m.serves) + ' people');
    const change = by => () => { const s = Math.min(20, Math.max(1, m.serves + by)); set({ ['meal:' + m.id]: { n: m.name, s, o: m.at }, 'set:people': s }); };
    const step = (sign, by, label) => { const b = button(sign, 'plain sign', change(by)); b.id = `m${by}-${m.id}`; b.setAttribute('aria-label', `${label} for ${m.name}`); return b; };
    steps.append(step('−', -1, 'Fewer people'), out, step('+', 1, 'More people'));
    const parts = button('Ingredients', 'plain', () => recipe(m.name, null, m)), gone = button('Remove', 'plain', () => { set({ ['meal:' + m.id]: null }); $('wish').focus(); });
    parts.setAttribute('aria-label', 'Ingredients of ' + m.name); gone.setAttribute('aria-label', 'Remove ' + m.name);
    parts.id = 'p-' + m.id; gone.id = 'g-' + m.id;
    return el('li', '', el('span', 'fig', m.name), steps, el('div', '', parts, gone));
  }));
}

function thing(i) {
  const box = el('input'), much = amount(i.sum), text = el('span', '', el('b', '', i.name));
  box.type = 'checkbox'; box.checked = i.got; box.id = 'tick-' + i.id.replace(/ /g, '-');
  box.addEventListener('change', () => set({ ['tick:' + i.id]: box.checked ? i.sum : null }));
  if (i.from.length) text.append(el('small', '', i.from.join(', ')));
  const row = el('li', i.got ? 'got' : '', el('label', '', box, text, el('span', 'much', much)));
  if (i.typed && !i.from.length) { const b = button('×', 'plain sign', () => { set({ ['item:' + i.id]: null, ['tick:' + i.id]: null }); $('count').focus({ preventScroll: true }); }); b.id = 'x-' + box.id; b.setAttribute('aria-label', 'Remove ' + i.name); row.append(b); }
  return row;
}

function drawThings() {
  const every = needed(), home = every.filter(isHome), buy = every.filter(i => !isHome(i)), left = buy.filter(i => !i.got).length;
  $('count').textContent = !buy.length ? 'Your list is empty' : !left ? 'You have everything' : left < buy.length ? `${lab.num(left)} of ${lab.num(buy.length)} left` : left === 1 ? '1 thing to buy' : `${lab.num(left)} things to buy`;
  const groups = new Map();
  buy.forEach(i => groups.set(i.place, [...(groups.get(i.place) || []), i]));
  $('aisles').replaceChildren(...[...groups].map(([place, some]) => el('section', 'aisle', el('h3', '', aisleNames[place] || 'Other'), el('ul', 'things', ...some.map(thing)))));
  $('home').hidden = !home.length;
  $('home').querySelector('summary').textContent = 'Probably at home: ' + lab.num(home.length);
  $('home').querySelector('ul').replaceChildren(...home.map(i => {
    const b = button('Buy it', 'plain', () => { set({ ['home:' + i.id]: true, ['tick:' + i.id]: null }); $('home').querySelector('summary').focus({ preventScroll: true }); });
    b.id = 'buy-' + i.id.replace(/ /g, '-'); b.setAttribute('aria-label', 'Buy ' + i.name);
    return el('li', '', el('label', '', el('span'), el('span', '', el('b', '', i.name)), b));
  }));
  $('clear').hidden = !every.length;
  if (every.length) $('undo').hidden = true;
}

let shown = '';
function drawKnown() {
  const own = ownDishes(), names = [...new Map([...book, ...own])].map(([, d]) => d.name).sort((a, b) => a.localeCompare(b));
  if (shown === names.join()) return;
  shown = names.join();
  $('known').querySelector('summary').textContent = `All ${lab.num(names.length)} dishes I know`;
  $('known').querySelector('div').replaceChildren(...names.map(name => button(name, '', () => saidAdded(add({ meals: [{ name }], buy: [] })))));
}

let before = null;
$('clear').addEventListener('click', () => {
  before = {};
  const none = {};
  for (const kind of ['meal', 'item', 'tick', 'home']) for (const [id, v] of all(kind)) { before[kind + ':' + id] = v; none[kind + ':' + id] = null; }
  set(none); say(''); $('undo').hidden = false; $('undo').focus();
});
$('undo').addEventListener('click', () => { $('undo').hidden = true; if (before) set(before); before = null; $('count').focus({ preventScroll: true }); });

draw(); sync();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();

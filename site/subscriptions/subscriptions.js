// Subscriptions: a chart of the next twelve months and the list below it. api.php keeps the entries.
// A link with "#add=" brings entries along, as base64 of {"<id>": {…}}. Browsers do not send that part to the server; nothing is saved before "Save them".
(() => {
const $ = id => document.getElementById(id), { el } = lab;
// Green and clay are hard to tell apart for some people, so they never touch in the chart
const KINDS = { home: 'Everyday life', apps: 'Games and apps', fun: 'Films and music', other: 'Everything else' };
const EVERY = { 1: 'a month', 3: 'every 3 months', 6: 'every 6 months', 12: 'a year', 24: 'every 2 years' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const euro = cents => lab.num(cents / 100, 2) + ' €';
const plural = (n, one, many) => `${lab.num(n)} ${n === 1 ? one : many}`;

// Months are counted from the year 0, so that they can be added and compared
const count = text => { const [y, m] = text.split('-').map(Number); return y * 12 + m - 1; };
const today = new Date(), NOW = today.getFullYear() * 12 + today.getMonth();
const monthText = n => `${Math.floor(n / 12)}-${String(n % 12 + 1).padStart(2, '0')}`;
const monthName = n => `${MONTHS[n % 12]} ${Math.floor(n / 12)}`;
const day = text => text.split('-').reverse().join('.');
const todayText = `${monthText(NOW)}-${String(today.getDate()).padStart(2, '0')}`;

let list = {}, view = 'each';
const over = e => e.until !== '' && count(e.until) < NOW;
const paidIn = (e, m) => m >= count(e.from) && (e.until === '' || m <= count(e.until)) && (m - count(e.from)) % e.every === 0 ? e.cents : 0;
const nextPayment = e => { for (let m = Math.max(NOW, count(e.from)), i = 0; i < 25; m++, i++) if (paidIn(e, m)) return m; return null; };
/** In the order of the chart: by kind, then the most expensive first */
const sorted = () => Object.entries(list).map(([id, e]) => ({ id, ...e })).sort((a, b) => over(a) - over(b) || Object.keys(KINDS).indexOf(a.kind) - Object.keys(KINDS).indexOf(b.kind) || b.cents / b.every - a.cents / a.every || a.name.localeCompare(b.name));

async function ask(changes) {
  const answer = await fetch('api.php', { cache: 'no-store', ...(changes ? { method: 'POST', body: new URLSearchParams({ save: JSON.stringify(changes) }) } : {}) });
  if (answer.status === 401) { lab.signedIn('subscriptions', false); location.replace('/signin/?to=/subscriptions/'); return new Promise(() => {}); }
  const data = await answer.json().catch(() => ({}));
  if (!answer.ok) throw new Error(data.problem || 'This did not work. Please try again.');
  list = data.list; draw();
}
function problem(text) { $('problem').textContent = text; $('problem').hidden = !text; }
async function save(changes) {
  problem('');
  try { await ask(changes); return true; } catch (error) { problem(error instanceof TypeError ? 'No connection. Nothing was saved.' : error.message); return false; }
}

// ---------- Chart ----------
const svgEl = (name, set, ...inside) => { const n = document.createElementNS('http://www.w3.org/2000/svg', name); for (const k in set) n.setAttribute(k, set[k]); n.append(...inside); return n; };
/** The next round number for the top of the chart, in cents */
function round(max) { const p = 10 ** Math.floor(Math.log10(max)); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map(f => f * p).find(n => n >= max); }

function chart(all) {
  const width = Math.max(320, $('chart').clientWidth), small = width < 640, tall = small ? 300 : 380, left = small ? 50 : 72, top = 34, floor = tall - 34, step = (width - left) / 12, bar = Math.min(step - (small ? 5 : 16), 64);
  const bars = Array.from({ length: 12 }, (_, i) => {
    const parts = all.map(e => ({ e, cents: view === 'each' ? paidIn(e, NOW + i) : Array.from({ length: i + 1 }, (_, j) => paidIn(e, NOW + j)).reduce((a, b) => a + b, 0) })).filter(p => p.cents);
    return { m: NOW + i, parts, sum: parts.reduce((a, p) => a + p.cents, 0) };
  });
  const top1 = Math.max(...bars.map(b => b.sum)), high = round(top1 || 1000), y = cents => floor - cents / high * (floor - top);
  const svg = svgEl('svg', { viewBox: `0 0 ${width} ${tall}`, role: 'group', 'aria-label': (view === 'each' ? 'Costs in each month' : 'Costs added up from now on') + `, from ${monthName(NOW)} to ${monthName(NOW + 11)}` });
  [.5, 1].forEach(p => svg.append(svgEl('path', { class: 'grid', d: `M${left} ${y(high * p)}H${width}` }), svgEl('text', { class: 'side', x: 0, y: y(high * p) + 5 }, lab.num(high * p / 100, high * p % 100 ? 2 : 0) + ' €')));
  svg.append(svgEl('path', { class: 'grid', d: `M${left} ${floor}H${width}` }));
  const values = [];   // drawn last, so that no bar covers them
  bars.forEach((b, i) => {
    const x = left + i * step + (step - bar) / 2, name = monthName(b.m), g = svgEl('g', { class: 'month', tabindex: 0, role: 'img', 'aria-label': `${name}: ${euro(b.sum)}${b.parts.length ? '. ' + b.parts.map(p => `${p.e.name} ${euro(p.cents)}`).join(', ') : ''}` });
    let done = 0;
    b.parts.forEach((p, n) => {
      const low = y(done), up = y(done += p.cents), last = n === b.parts.length - 1, gap = n ? 2 : 0, h = Math.max(1, low - up - gap), r = last ? Math.min(6, h, bar / 2) : 0, bottom = low - gap;
      g.append(svgEl('path', { class: 'part', 'data-kind': p.e.kind, d: `M${x} ${bottom}V${bottom - h + r}q0-${r} ${r}-${r}h${bar - 2 * r}q${r} 0 ${r} ${r}V${bottom}z` }));
    });
    // Only the first, the last and the highest month carry their value
    if (b.sum && ((i === 0 && !(small && view === 'sum')) || i === 11 || (b.sum === top1 && bars.findIndex(o => o.sum === top1) === i))) {
      const t = svgEl('text', { class: 'value', x: x + bar / 2, y: y(b.sum) - 9 }, lab.num(b.sum / 100) + ' €');
      if (small && i === 0) { t.setAttribute('x', x); t.style.textAnchor = 'start'; } if (small && i === 11) { t.setAttribute('x', x + bar); t.style.textAnchor = 'end'; }
      t.style.cssText += ';stroke:var(--page);stroke-width:5;paint-order:stroke;stroke-linejoin:round';
      t.style.pointerEvents = 'none'; t.setAttribute('aria-hidden', 'true'); values.push(t);
    }
    g.append(svgEl('text', { x: x + bar / 2, y: tall - 10 }, MONTHS[b.m % 12].slice(0, small ? 1 : 3)), svgEl('rect', { class: 'hit', x: left + i * step, y: top - 24, width: step, height: tall - top + 24, rx: 6 }));
    const show = () => tip(g, b, name);
    g.addEventListener('pointerenter', show); g.addEventListener('focus', show); g.addEventListener('click', show);
    g.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); }); g.addEventListener('blur', hide);
    svg.append(g);
  });
  svg.append(...values);
  $('chart').replaceChildren(svg);
}
function tip(at, b, name) {
  const some = [...b.parts].sort((p, q) => q.cents - p.cents), rest = some.slice(8);
  $('tip').replaceChildren(el('b', '', `${name}: ${euro(b.sum)}`), ...some.slice(0, 8).map(p => el('span', '', el('i', '', p.e.name), euro(p.cents))), ...(rest.length ? [el('span', '', el('i', '', `${lab.num(rest.length)} more`), euro(rest.reduce((a, p) => a + p.cents, 0)))] : []));
  $('tip').hidden = false;
  const r = at.getBoundingClientRect(), t = $('tip').getBoundingClientRect();
  $('tip').style.left = Math.max(10, Math.min(innerWidth - t.width - 10, r.right + 8 + t.width > innerWidth ? r.left - t.width - 8 : r.right + 8)) + 'px';
  $('tip').style.top = Math.max(90, Math.min(innerHeight - t.height - 10, r.top + 20)) + 'px';
}
const hide = () => { $('tip').hidden = true; };
addEventListener('scroll', hide, { passive: true });
document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
document.addEventListener('pointerdown', e => { if (!e.target.closest('.month')) hide(); });
let wide = 0;
new ResizeObserver(() => { const w = $('chart').clientWidth; if (w && w !== wide && Object.keys(list).length) { wide = w; hide(); chart(sorted().filter(e => !over(e))); } }).observe($('chart'));

const tabs = { each: $('tab-each'), sum: $('tab-sum') };
for (const name in tabs) {
  tabs[name].addEventListener('click', () => { view = name; for (const n in tabs) { tabs[n].setAttribute('aria-selected', n === name); tabs[n].tabIndex = n === name ? 0 : -1; } $('chart').setAttribute('aria-labelledby', 'tab-' + name); draw(); });
  tabs[name].addEventListener('keydown', e => { if (/^Arrow(Left|Right)$/.test(e.key)) { const other = tabs[name === 'each' ? 'sum' : 'each']; other.click(); other.focus(); } });
}

// ---------- Page ----------
const about = e => {
  const next = nextPayment(e), parts = [];
  if (over(e)) return `Ended in ${monthName(count(e.until))}`;
  if (e.every > 1 && next !== null) parts.push('Next in ' + monthName(next)); else if (count(e.from) > NOW) parts.push('From ' + monthName(count(e.from)));
  if (e.until) parts.push('Ends in ' + monthName(count(e.until)));
  if (e.cancel >= todayText) parts.push('Cancel by ' + day(e.cancel));
  return parts.join('. ');
};
function line(e) {
  const text = el('span', '', el('b', '', e.name)), more = about(e), name = el('span', 'name', el('i', 'dot'), text), price = el('span', 'price', euro(e.cents), el('small', '', EVERY[e.every]));
  if (more) text.append(el('small', '', more));
  const row = el('li', over(e) ? 'over' : '', name, price);
  row.dataset.kind = e.kind;
  return row;
}
function draw() {
  const all = sorted(), on = all.filter(e => !over(e));
  $('wait').hidden = true; $('page').hidden = false; hide();
  const year = on.reduce((a, e) => a + Array.from({ length: 12 }, (_, i) => paidIn(e, NOW + i)).reduce((x, y) => x + y, 0), 0);
  $('title').textContent = on.length ? `${euro(Math.round(year / 12))} a month` : 'No subscriptions yet';
  $('sum').textContent = on.length ? `That is the average of the next twelve months: ${euro(year)} in total for ${plural(on.length, 'subscription', 'subscriptions')}.` : 'Add the first one, and the chart appears here.';
  $('figure').hidden = !on.length;
  $('key').replaceChildren(...Object.keys(KINDS).filter(k => on.some(e => e.kind === k)).map(k => { const n = el('li', '', el('i', 'dot'), KINDS[k]); n.dataset.kind = k; return n; }));
  if (on.length) chart(on);
  $('rows').replaceChildren(...all.map(e => {
    const row = line(e), b = el('button', 'plain', 'Change');
    b.type = 'button'; b.id = 'change-' + e.id; b.setAttribute('aria-label', 'Change ' + e.name); b.addEventListener('click', () => edit(e)); row.append(b);
    return row;
  }));
}

function field(label, input, set) { Object.assign(input, set); return el('label', '', label, input); }
function choice(options, value) { const s = el('select'); for (const [v, text] of options) { const o = el('option', '', text); o.value = v; o.selected = String(v) === String(value); s.append(o); } return s; }
/** A list for a month: browsers differ too much in their own field for it */
function monthField(label, value, empty) {
  const n = value ? count(value) : null, first = Math.min(NOW - 24, n ?? NOW), last = Math.max(NOW + 36, n ?? NOW), s = choice([...(empty ? [['', empty]] : []), ...Array.from({ length: last + 1 - first }, (_, i) => [monthText(first + i), monthName(first + i)])], value);
  return field(label, s, { name: empty ? 'until' : 'from' });
}
function edit(e) {
  const form = $('form'), now = e || { name: '', cents: 0, every: 1, from: monthText(NOW), until: '', cancel: '', kind: 'other' };
  // Made once, so that pressing Save twice cannot make two entries
  const id = e?.id || 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  problem('');
  const save1 = el('button', 'button', 'Save'), cancel = el('button', 'button soft', 'Cancel'), row = el('div', 'buttons', save1, cancel);
  const close = () => { form.hidden = true; (e && $('change-' + e.id) || $('new')).focus(); };
  cancel.type = 'button'; cancel.addEventListener('click', () => { problem(''); close(); });
  if (e) { const gone = el('button', 'plain', 'Delete'); gone.type = 'button'; let sure = false; gone.addEventListener('click', async () => { if (!sure) { sure = true; gone.textContent = 'Yes, delete it'; return; } if (await save({ [e.id]: null })) { form.hidden = true; $('new').focus(); } }); row.append(gone); }
  form.replaceChildren(
    field('Name', el('input'), { name: 'name', value: now.name, required: true, maxLength: 60, autocomplete: 'off' }),
    field('Price in euros', el('input'), { name: 'price', value: now.cents ? lab.num(now.cents / 100, 2) : '', required: true, inputMode: 'decimal', placeholder: '9,99', autocomplete: 'off' }),
    field('Paid', choice([[1, 'Every month'], [3, 'Every 3 months'], [6, 'Every 6 months'], [12, 'Every year'], [24, 'Every 2 years']], now.every), { name: 'every' }),
    monthField('First or next payment', now.from), monthField('Last payment', now.until, 'No end'),
    field('Last day to cancel, if you want', el('input'), { type: 'date', name: 'cancel', value: now.cancel }),
    field('Kind', choice(Object.entries(KINDS), now.kind), { name: 'kind' }), row);
  form.onsubmit = async event => {
    event.preventDefault();
    const f = form.elements, text = f.price.value.replace(/[€\s]/g, '');
    // 1.234,50 and 9,99, but 9.99 is a price too
    const price = /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(text) ? text.replace(/\./g, '').replace(',', '.') : text.replace(',', '.');
    if (!/^\d+(\.\d{1,2})?$/.test(price)) { problem('Please write the price like 9,99.'); f.price.focus(); return; }
    save1.disabled = true;
    const saved = await save({ [id]: { name: f.name.value, cents: Math.round(price * 100), every: Number(f.every.value), from: f.from.value, until: f.until.value, cancel: f.cancel.value, kind: f.kind.value } });
    save1.disabled = false;
    if (saved) close();
  };
  form.hidden = false; form.scrollIntoView({ block: 'nearest' }); form.elements.name.focus();
}
$('new').addEventListener('click', () => edit());

// ---------- Entries from a link ----------
// They wait in this tab while someone signs in, because the address does not survive that
const WAITING = 'subscriptions-add';
let link = '';
function take() {
  const found = /^#add=([\w-]+)$/.exec(location.hash)?.[1];
  try { if (found) sessionStorage.setItem(WAITING, found); link = found || sessionStorage.getItem(WAITING) || ''; } catch { link = found || ''; }
  if (location.hash) history.replaceState(null, '', location.pathname);
}
const fine = e => e && typeof e.name === 'string' && e.name.trim() && e.name.length <= 60 && Number.isInteger(e.cents) && e.cents > 0 && e.every in EVERY && [e.from, e.until].every((m, i) => (i && m === '') || /^20\d\d-(0[1-9]|1[0-2])$/.test(m)) && typeof e.cancel === 'string' && e.kind in KINDS;
function offer() {
  if (!link) return;
  let found = null;
  try { found = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(link.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); } catch {}
  const some = Object.entries(found || {}), good = some.length > 0 && some.length <= 200 && some.every(([, e]) => fine(e)), done = () => { try { sessionStorage.removeItem(WAITING); } catch {} link = ''; $('import').hidden = true; };
  $('import-title').textContent = good ? `Save ${plural(some.length, 'subscription', 'subscriptions')}?` : 'This link could not be read';
  $('import-list').replaceChildren(...(good ? some : []).map(([id, e]) => {
    const row = line(e), old = list[id];
    if (old) row.querySelector('.name span').append(el('small', '', `Replaces ${old.name}, ${euro(old.cents)} ${EVERY[old.every]}`));
    return row;
  }));
  $('import').hidden = false; $('import-yes').hidden = !good; $('import-no').textContent = good ? 'Not now' : 'Close';
  $('import-no').onclick = done;
  $('import-yes').onclick = async () => { if (await save(found)) { done(); $('title').scrollIntoView({ block: 'center' }); } else $('problem').scrollIntoView({ block: 'center' }); };
  $('import').scrollIntoView({ block: 'center' });
}
take();
// The page may be open already when someone opens a link
addEventListener('hashchange', () => { if (/^#add=/.test(location.hash)) { take(); offer(); } });

ask().then(() => { lab.signedIn('subscriptions', true); offer(); }).catch(() => { $('wait').textContent = 'Your subscriptions could not be loaded. Please open the page again.'; });
})();

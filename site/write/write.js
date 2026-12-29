// The writing space: the list of documents and the editor.
// A document is safe in three places while writing: here, in this browser until the server has it, and on the server.
import { EditorState, EditorSelection, EditorView, keymap, placeholder, drawSelection, defaultKeymap, history, historyKeymap, search, searchKeymap } from './engine/codemirror.js?v=1';
import { typstLook } from './typst-look.js?v=1';
import { example } from './example.js?v=1';

const $ = id => document.getElementById(id);
const phone = matchMedia('(max-width: 860px)');
const newId = () => [...crypto.getRandomValues(new Uint8Array(6))].map(b => b.toString(16).padStart(2, '0')).join('');
// The document whose link was opened before signing in (see locked.js)
try { const wanted = sessionStorage.getItem('write-open'); sessionStorage.removeItem('write-open'); if (wanted && !location.hash) window.history.replaceState(null, '', wanted); } catch {}
const page = newId();   // tells the server which open page saved something
const NEW = 'Untitled';

// ---------- The server ----------

async function ask(query, options) {
  const answer = await fetch('api.php' + query, options);
  if (answer.status === 401) { location.reload(); throw new Error('signed out'); }
  return answer;
}
const send = (data, options) => ask('', { method: 'POST', body: JSON.stringify(data), signal: AbortSignal.timeout(15000), ...options });

/** Text that the server does not have yet, kept in this browser. */
const drafts = {
  get(id) { try { return JSON.parse(localStorage.getItem('write-' + id)); } catch { return null; } },
  set(id, draft) { try { draft ? localStorage.setItem('write-' + id, JSON.stringify(draft)) : localStorage.removeItem('write-' + id); } catch {} },
  all() { try { return Object.keys(localStorage).filter(k => /^write-[0-9a-f]{12}$/.test(k)).map(k => k.slice(6)); } catch { return []; } },
};

// ---------- What the text says about itself ----------

const plain = s => s.replace(/#\w+(\([^)]*\))?|[*_`$[\]\\]|<[\w-]+>/g, '').replace(/\s+/g, ' ').trim();

/** A document is called after its first heading, or else its first words. */
function titleOf(text) {
  const heading = text.match(/^\s*=+\s+(.+)$/m)?.[1];
  const line = heading ?? text.split('\n').find(l => l.trim() && !/^\s*(#|\/\/|\$)/.test(l)) ?? '';
  return [...plain(line)].slice(0, 90).join('') || NEW;
}

/** German or English? It decides about quotation marks and where words are split. */
function languageOf(text) {
  const count = r => (text.match(r) ?? []).length;
  return count(/\b(der|die|das|und|ist|nicht|ein|eine|mit|für|ich|auf|zu)\b|[äöüß]/gi) > count(/\b(the|and|is|of|to|a|in|with|for|not|that|it)\b/gi) ? 'de' : 'en';
}

// ---------- Showing ----------

const notes = new Map();   // the most important message wins: save before pages
function note(kind, text, action) {
  text ? notes.set(kind, { text, action }) : notes.delete(kind);
  const top = notes.get('save') ?? notes.get('do') ?? notes.get('pages');
  $('note').hidden = !top;
  if (!top) return;
  const parts = [lab.el('span', '', top.text)];
  if (top.action) { const b = lab.el('button', 'plain', top.action[0]); b.type = 'button'; b.addEventListener('click', top.action[1]); parts.push(b); }
  $('note').replaceChildren(...parts);
}

function when(at) {
  const d = new Date(at * 1000), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
  const time = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  return days <= 0 ? `Today, ${time}` : days === 1 ? `Yesterday, ${time}` : d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function tab(name) {
  $('desk').dataset.show = name;
  for (const t of ['text', 'pages']) { const on = t === name; $('tab-' + t).setAttribute('aria-selected', on); $('tab-' + t).tabIndex = on ? 0 : -1; }
}

// ---------- The list ----------

async function showList() {
  const mine = turn;
  await close();
  if (turn !== mine) return;
  $('desk').hidden = true; $('home').hidden = false;
  document.title = 'Write | Aaron’s lab';
  scrollTo(0, 0);
  await sendDrafts();
  let documents = [], reached = true;
  try { const answer = await ask('?list'); if (!answer.ok) throw 0; documents = (await answer.json()).documents; } catch { reached = false; }
  if (turn !== mine) return;   // a document was opened meanwhile
  const known = new Set(documents.map(d => d.id)), unsaved = new Set(drafts.all());
  const waiting = [...unsaved].filter(id => !known.has(id)).map(id => ({ id, title: titleOf(drafts.get(id)?.text ?? ''), at: null }));
  $('documents').replaceChildren(...[...waiting, ...documents].map(d => {
    const link = lab.el('a', '', lab.el('span', 'fig', d.title), lab.el('span', 'quiet', unsaved.has(d.id) ? 'Not saved on the server yet' : when(d.at)));
    link.href = '#' + d.id;
    return lab.el('li', '', link);
  }));
  $('empty').textContent = !reached ? 'The documents can’t be loaded right now. Check your connection and open this page again.' : 'Nothing here yet. Everything you write is saved by itself.';
  $('empty').hidden = reached && documents.length + waiting.length > 0;
}

// ---------- One document ----------

let doc = null;    // {id, rev, by, saved (the text the server has), pictures, from}
let view = null;   // the editor
let starting = null;   // text for a document that does not exist yet

const extensions = [
  history(), drawSelection(), EditorView.lineWrapping, search({ top: true }), typstLook,
  placeholder('Start writing. Begin a line with = and a space for a title.'),
  keymap.of([
    { key: 'Mod-b', run: () => add('bold') }, { key: 'Mod-i', run: () => add('italic') },
    { key: 'Mod-s', run: () => { save(); return true; } },
    { key: 'Enter', run: nextItem },
    ...defaultKeymap, ...historyKeymap, ...searchKeymap,
  ]),
  EditorView.contentAttributes.of({ spellcheck: 'true', autocorrect: 'on', autocapitalize: 'sentences', 'aria-label': 'Text of the document' }),
  EditorView.updateListener.of(update => {
    if (update.docChanged) changed();
    if (update.selectionSet || update.docChanged) follow();
  }),
  EditorView.domEventHandlers({
    paste: e => pictureFrom(e.clipboardData, e),
    drop: e => pictureFrom(e.dataTransfer, e),
  }),
];
const text = () => view.state.doc.toString();

async function openDocument(id) {
  const now = turn;
  await close();
  await sending;
  if (turn !== now) return;   // something else was opened meanwhile
  const mine = doc = { id, rev: 0, by: page, saved: '', pictures: [], from: null };
  $('home').hidden = true; $('desk').hidden = false;
  tab('text'); menu(false); notes.clear(); note();
  $('title').textContent = ''; $('state').textContent = 'Loading …';
  $('more').disabled = true;
  clearPages();
  const draft = drafts.get(id);
  let found = null, reached = true;
  if (starting === null) {
    try { const answer = await ask('?doc=' + id); if (answer.ok) found = await answer.json(); else if (answer.status !== 404) throw 0; } catch { reached = false; }
  }
  if (doc !== mine) return;
  if (!found && !draft && reached && sessionStorage.getItem('write-new') === id) starting = '';   // a new document, opened again before anything was written
  if (!found && !draft && starting === null) {
    note('do', reached ? 'This document no longer exists.' : 'The document can’t be loaded right now.', reached ? ['All documents', () => location.hash = ''] : ['Try again', () => openDocument(id)]);
    $('state').textContent = '';
    return;
  }
  if (found) Object.assign(doc, { rev: found.rev, saved: found.text, pictures: found.pictures });
  // What this browser kept is newer than the server, or both changed. The server decides that when it is saved
  if (draft && draft.text !== found?.text) Object.assign(doc, { rev: draft.rev, by: draft.by });
  const content = draft?.text ?? found?.text ?? starting ?? '';
  if (starting !== null) doc.saved = starting;   // an untouched new document or example is not worth keeping
  starting = null;
  view = new EditorView({ parent: $('text'), state: EditorState.create({ doc: content, extensions }) });
  $('state').textContent = '';
  $('more').disabled = false;
  if (draft && content === doc.saved) drafts.set(id, null);   // the last save did arrive
  name(content);
  maker.post({ do: 'forget' });
  await Promise.all(doc.pictures.map(p => loadPicture(id, p)));
  if (doc !== mine) return;
  layout();
  if (content !== doc.saved && draft) save();
  if (!content || !phone.matches) view.focus();
}

async function close() {
  if (!doc) return;
  const leaving = view && save();
  clearTimeout(saving); clearTimeout(waiting);
  view?.destroy();
  view = null; doc = null;
  await leaving;
}

function name(content) {
  const title = titleOf(content);
  $('title').textContent = title;
  document.title = title + ' | Write';
}

// ---------- Saving ----------

let saving, busy = null;

function changed() {
  const now = text();
  drafts.set(doc.id, now === doc.saved ? null : { text: now, rev: doc.rev, by: doc.by });
  name(now);
  $('state').textContent = now === doc.saved ? 'Saved' : 'Saving …';
  clearTimeout(saving);
  saving = setTimeout(save, 900);
  layout();
}

/** Saves what is new. Only one save runs at a time; it goes on until nothing is new. */
function save(options) {
  clearTimeout(saving);
  if (!doc || !view) return busy;
  const d = doc, now = text();
  const run = (busy ?? Promise.resolve()).then(() => store(d, doc === d && view ? text() : now, options)).finally(() => { if (busy === run) busy = null; });
  return busy = run;
}

async function store(d, content, options) {
  if (content === d.saved) { drafts.set(d.id, null); if (doc === d) { $('state').textContent = d.rev ? 'Saved' : ''; note('save'); } return true; }
  try {
    const answer = await send({ do: 'save', id: d.id, rev: d.rev, by: d.by, text: content, title: titleOf(content), from: d.from }, options);
    if (answer.status === 409) return await separate(d, content);
    if (answer.status === 413) { if (doc === d) { $('state').textContent = 'Not saved'; note('save', 'This document is too long to save. Please split it into two.'); } return false; }
    if (!answer.ok) throw new Error('save ' + answer.status);
    const { rev, pictures } = await answer.json();
    Object.assign(d, { rev, pictures, saved: content, by: page });
    const kept = drafts.get(d.id);
    drafts.set(d.id, !kept || kept.text === content ? null : { ...kept, rev, by: page });
    if (doc === d) { note('save'); $('state').textContent = view && text() !== content ? 'Saving …' : 'Saved'; }
    return true;
  } catch (error) {
    if (doc === d) {
      $('state').textContent = 'Not saved yet';
      note('save', (/^save/.test(error.message) ? 'The server could not save this.' : 'No connection to the server.') + ' Your text is kept on this device and saved as soon as it works again.');
      clearTimeout(saving); saving = setTimeout(save, 6000);
    }
    return false;
  }
}

/** Sends text that could not be saved before. Not for the open document, which takes care of itself. */
let sending = null;
function sendDrafts() {
  return sending ??= (async () => {
    for (const id of drafts.all()) {
      const draft = drafts.get(id);
      if (draft && doc?.id !== id && !await store({ id, rev: draft.rev, by: draft.by, saved: null, pictures: [], from: null }, draft.text)) return;
    }
  })().finally(() => { sending = null; });
}

/** The document changed on another device too. Both versions stay: this one becomes a document of its own. */
async function separate(d, content) {
  const old = d.id;
  const copy = { ...d, id: newId(), rev: 0, by: page, saved: '', from: old };
  drafts.set(copy.id, { text: content, rev: 0, by: page });
  drafts.set(old, null);
  Object.assign(d, copy);
  if (doc === d) { window.history.replaceState(null, '', '#' + d.id); shown = d.id; }
  const done = await store(d, content);
  if (doc === d) note('do', 'This document was also changed on another device. What you see here is now a separate copy.', ['Open the other one', () => location.hash = old]);
  return done;
}

/** Back on this page: take over what was written on another device in the meantime. */
async function refresh() {
  const d = doc;
  if (!d || !view || busy || text() !== d.saved) { if (d && view) save(); return; }
  try {
    const answer = await ask('?doc=' + d.id);
    if (!answer.ok) return;
    const found = await answer.json();
    if (doc !== d || found.rev <= d.rev) return;
    await Promise.all(found.pictures.filter(p => !d.pictures.includes(p)).map(p => loadPicture(d.id, p)));
    // Something was written while this was loading: then saving decides, and makes a copy
    if (doc !== d || !view || busy || text() !== d.saved || found.rev <= d.rev) return;
    Object.assign(d, { rev: found.rev, saved: found.text, pictures: found.pictures });
    const at = Math.min(view.state.selection.main.head, found.text.length);
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: found.text }, selection: { anchor: at } });
  } catch {}
}
document.addEventListener('visibilitychange', () => {
  if (!doc || !view) return;
  // keepalive lets the save finish when the browser closes the page; it only takes 64 KB
  if (document.hidden) { if (text() !== doc.saved) save({ keepalive: text().length < 15000 }); } else refresh();
});
addEventListener('online', () => { save(); sendDrafts(); });

// ---------- Adding things ----------

/** Puts signs around the selection, or takes them away again. */
function around(sign) {
  view.dispatch(view.state.changeByRange(range => {
    const { from, to } = range, s = view.state, n = sign.length;
    if (s.sliceDoc(from - n, from) === sign && s.sliceDoc(to, to + n) === sign) {
      return { changes: [{ from: from - n, to: from }, { from: to, to: to + n }], range: EditorSelection.range(from - n, to - n) };
    }
    return { changes: [{ from, insert: sign }, { from: to, insert: sign }], range: EditorSelection.range(from + n, to + n) };
  }));
}

/** Changes the beginning of every selected line. */
function lines(change) {
  const s = view.state, { from, to } = s.selection.main, changes = [];
  for (let n = s.doc.lineAt(from).number; n <= s.doc.lineAt(to).number; n++) {
    const line = s.doc.line(n), had = line.text.match(/^(?:=+|[-+])\s+/)?.[0] ?? '';
    changes.push({ from: line.from, to: line.from + had.length, insert: change(had.trim()) });
  }
  const set = s.changes(changes);
  view.dispatch({ changes: set, selection: { anchor: set.mapPos(from, 1), head: set.mapPos(to, 1) }, scrollIntoView: true });
}

/** Adds something in lines of its own and selects the part to fill in, which is marked with « ». */
function block(snippet) {
  const s = view.state;
  let line = s.doc.lineAt(s.selection.main.head), first = line.number, depth = 0;
  // Never in the middle of a picture or table: go to where its brackets close
  while (first > 1 && s.doc.line(first - 1).text.trim()) first--;
  for (let n = first; n <= s.doc.lines; n++) {
    const l = s.doc.line(n);
    if (n > line.number && depth <= 0) break;
    for (const c of l.text) depth += '([{'.includes(c) ? 1 : ')]}'.includes(c) ? -1 : 0;
    if (n > line.number) line = l;
  }
  const empty = !line.text.trim();
  const from = empty ? line.from : line.to, before = empty ? '' : '\n\n';
  const start = snippet.indexOf('«'), end = snippet.indexOf('»') - 1;
  const insert = before + snippet.replace(/[«»]/g, '') + '\n';
  view.dispatch({ changes: { from, to: line.to, insert }, selection: { anchor: from + before.length + start, head: from + before.length + end }, scrollIntoView: true });
}

function add(what) {
  if (!view) return true;
  if (what === 'bold') around('*');
  if (what === 'italic') around('_');
  if (what === 'heading') lines(had => ({ '': '= ', '=': '== ', '==': '=== ' })[had] ?? (/^=/.test(had) ? '' : '= '));
  if (what === 'list') lines(had => had === '-' ? '' : '- ');
  if (what === 'numbers') lines(had => had === '+' ? '' : '+ ');
  if (what === 'formula') {
    const { from, to } = view.state.selection.main, chosen = view.state.sliceDoc(from, to), alone = !chosen && !view.state.doc.lineAt(from).text.trim();
    // With spaces inside, a formula gets a line of its own
    if (alone) block('$ «x^2 + y^2 = z^2» $'); else view.dispatch({ changes: { from, to, insert: `$${chosen || 'x^2'}$` }, selection: { anchor: from + 1, head: from + 1 + (chosen || 'x^2').length } });
  }
  if (what === 'table') block('#table(\n  columns: 3,\n  [«First»], [Second], [Third],\n  [1], [2], [3],\n  [4], [5], [6],\n)');
  if (what === 'picture') { $('file').click(); return true; }
  view.focus();
  return true;
}

/** Enter goes on with a list, and ends it on an empty item. */
function nextItem() {
  const s = view.state, { head, empty } = s.selection.main, line = s.doc.lineAt(head), item = line.text.match(/^(\s*[-+] )(.*)$/);
  if (!empty || !item || head < line.from + item[1].length) return false;
  if (!item[2].trim()) view.dispatch({ changes: { from: line.from, to: line.to } });
  else view.dispatch({ changes: { from: head, insert: '\n' + item[1] }, selection: { anchor: head + 1 + item[1].length }, scrollIntoView: true });
  return true;
}

// ---------- Pictures ----------

async function loadPicture(id, name) {
  try {
    const answer = await ask(`?doc=${id}&picture=${name}`);
    if (answer.ok) maker.post({ do: 'picture', name, bytes: new Uint8Array(await answer.arrayBuffer()) });
  } catch {}
}

function pictureFrom(data, event) {
  const file = [...data?.files ?? []].find(f => f.type.startsWith('image/'));
  if (!file || data.types.includes('text/plain')) return false;
  event.preventDefault();
  addPicture(file);
  return true;
}

/** Makes a picture smaller, which also removes hidden details such as the place it was taken, and adds it. */
async function addPicture(file) {
  const d = doc;
  note('do', 'Adding the picture …');
  try {
    const image = await createImageBitmap(file).catch(() => { throw new Error('This file can’t be read as a picture.'); });
    const scale = Math.min(1, 2000 / Math.max(image.width, image.height)), canvas = lab.el('canvas');
    canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale);
    const draw = canvas.getContext('2d'), blob = type => new Promise(done => canvas.toBlob(done, type, .86));
    draw.drawImage(image, 0, 0, canvas.width, canvas.height);
    // Screenshots and drawings stay sharp as PNG, photos become JPEG
    let ending = 'png', small = file.type === 'image/png' ? await blob('image/png') : null;
    if (!small || small.size > 1.5e6) {
      ending = 'jpg';
      draw.globalCompositeOperation = 'destination-over'; draw.fillStyle = 'white'; draw.fillRect(0, 0, canvas.width, canvas.height);
      small = await blob('image/jpeg');
    }
    const stem = file.name.replace(/\.\w+$/, '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'picture';
    // The server keeps pictures with a document, so the document has to be there first
    if (!d.rev) d.saved = null;
    if (!await save() || !d.rev) throw new Error('The picture can’t be added without a connection.');
    let name = `${stem}.${ending}`;
    for (let n = 2; d.pictures.includes(name); n++) name = `${stem}-${n}.${ending}`;
    const answer = await ask(`?doc=${d.id}&picture=${name}`, { method: 'POST', body: small, headers: { 'Content-Type': 'application/octet-stream' } });
    if (!answer.ok) throw new Error(answer.status === 413 ? 'This picture is too large.' : 'The picture could not be saved. Please try again.');
    d.pictures = (await answer.json()).pictures;
    if (doc !== d) return;
    maker.post({ do: 'picture', name, bytes: new Uint8Array(await small.arrayBuffer()) });
    block(`#figure(\n  image("${name}", width: 80%),\n  caption: [«What it shows»],\n)`);
    note('do');
    view.focus();
  } catch (error) { if (doc === d) note('do', error instanceof TypeError ? 'The picture can’t be added without a connection.' : error.message, ['Close', () => note('do')]); }
}

// ---------- The finished pages ----------

/** The part that lays out pages. It works on its own, one layout at a time, always with the latest text. */
const maker = {
  worker: null, ready: false, working: false, again: false,
  post(job) {
    if (!this.worker) {
      this.worker = new Worker('pages.js?v=1', { type: 'module' });
      this.worker.onmessage = ({ data }) => heard[data.type](data);
      this.worker.onerror = () => heard.broken({ during: 'start' });
      this.worker.postMessage({ do: 'start', size: Number($('desk').dataset.size) });
    }
    this.worker.postMessage(job);
  },
};
const job = () => { const now = text(); return { text: now, title: titleOf(now), lang: languageOf(now) }; };

function layout() {
  if (!doc || !view) return;
  if (maker.working) { maker.again = true; return; }
  maker.working = true; maker.again = false; maker.for = doc;
  maker.post({ do: 'layout', ...job() });
}

let sheets = [], places = [], version = 0, waiting, wantPdf = false;
const seen = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) { const sheet = sheets.find(s => s.box === target); if (sheet) { sheet.near = isIntersecting; isIntersecting ? draw(sheet) : release(sheet); } }
}, { root: $('pages'), rootMargin: '900px 0px' });
new ResizeObserver(() => sheets.forEach(draw)).observe($('pages'));

function clearPages() {
  seen.disconnect();
  sheets.forEach(s => s.box.remove());
  sheets = []; places = [];
  $('progress').hidden = false;
  if (!$('progress').textContent) $('progress').textContent = 'Getting your pages ready …';
}

function draw(sheet) {
  const wide = sheet.box.clientWidth;
  if (!sheet.near || !wide) return;
  const scale = Math.min(4, wide * Math.min(devicePixelRatio, 3) / sheet.size[0]);
  if (sheet.version === version && sheet.scale === scale) return;
  const same = sheet.scale === scale && sheet.key;
  Object.assign(sheet, { version, scale });
  maker.post({ do: 'draw', page: sheets.indexOf(sheet), scale, version, key: same || null });
}

/** Pages far away give their memory back; a phone has little of it. */
function release(sheet) { sheet.canvas.width = sheet.canvas.height = 0; sheet.scale = sheet.key = null; sheet.version = -1; }

const EXPLAIN = [
  [/^unclosed delimiter/, 'Something is opened here but not closed: a bracket, a * or a $.'],
  [/^unclosed (string|raw)/, 'A quotation mark or ` is missing its partner.'],
  [/^unknown variable: (.+)/, m => `“${m[1]}” is not a name I know. In a formula, put words in quotes: "${m[1]}".`],
  [/^file not found/, 'This picture is not in the document. Add it with the picture button.'],
  [/^failed to load file|^file is not/, 'This picture can’t be shown.'],
];
function explain({ message, line }) {
  message = message.split(', hints:')[0];
  const found = EXPLAIN.find(([r]) => r.test(message)), why = found ? (typeof found[1] === 'function' ? found[1](message.match(found[0])) : found[1]) : message[0].toUpperCase() + message.slice(1) + '.';
  return line ? `Line ${lab.num(line)}: ${why}` : why;
}
function goTo(line) {
  if (!view) return;
  tab('text');
  const at = view.state.doc.line(Math.min(line, view.state.doc.lines));
  view.dispatch({ selection: { anchor: at.from, head: at.to }, effects: EditorView.scrollIntoView(at.from, { y: 'center' }) });
  view.focus();
}
const complain = problem => note('pages', explain(problem), problem.line ? ['Show me', () => goTo(problem.line)] : null);

const heard = {
  progress({ part }) { if (part < 1) $('progress').textContent = `Getting your pages ready: ${lab.num(part * 100)}%. This device keeps what it loads, so next time is quick.`; else $('progress').textContent = 'Almost there …'; },
  ready() { maker.ready = true; $('progress').textContent = 'Getting your pages ready …'; },
  layout(result) {
    maker.working = false;
    clearTimeout(waiting);
    if (maker.for !== doc) { layout(); return; }
    if (result.problem) {
      // Most mistakes are only half-typed words, so wait a little. Pages from before stay visible
      waiting = setTimeout(() => complain(result.problem), sheets.length ? 1200 : 0);
      $('progress').textContent = 'The pages appear as soon as the mistake is fixed.';
    }
    else {
      note('pages');
      ({ places, version } = result);
      $('progress').hidden = true;
      while (sheets.length > result.pages.length) { const s = sheets.pop(); seen.unobserve(s.box); s.box.remove(); }
      result.pages.forEach((size, i) => {
        let sheet = sheets[i];
        if (!sheet) {
          const canvas = lab.el('canvas'), box = lab.el('div', 'sheet-of-paper', canvas);
          canvas.width = canvas.height = 0;
          box.setAttribute('role', 'img');
          sheet = sheets[i] = { box, canvas, near: false, version: -1, scale: null, key: null };
          $('pages').append(box);
          seen.observe(box);
        }
        sheet.size = size;
        sheet.box.style.aspectRatio = size.join('/');
        sheet.box.setAttribute('aria-label', `Page ${i + 1} of ${result.pages.length}`);
        draw(sheet);
      });
      follow();
    }
    if (maker.again) layout();
  },
  page({ page: i, version: asked, scale, key, picture }) {
    const sheet = sheets[i];
    if (!sheet || !sheet.near || sheet.scale !== scale || asked !== sheet.version) { picture?.close(); return; }
    sheet.key = key;
    if (picture) { sheet.canvas.width = picture.width; sheet.canvas.height = picture.height; (sheet.paint ??= sheet.canvas.getContext('bitmaprenderer')).transferFromImageBitmap(picture); }
  },
  pdf({ bytes, problem }) {
    $('pdf').disabled = false;
    if (!wantPdf || !view) return;
    wantPdf = false;
    if (problem) { complain(problem); return; }
    hand(new File([bytes], titleOf(text()).replace(/[\\/:*?"<>|]+/g, ' ').trim() + '.pdf', { type: 'application/pdf' }));
  },
  broken({ during }) {
    maker.working = false; $('pdf').disabled = false;
    if (during === 'draw') return;
    maker.worker?.terminate();
    Object.assign(maker, { worker: null, ready: false, again: false });
    $('progress').textContent = '';
    note('pages', 'The finished pages can’t be shown right now. You can go on writing, and your text is still saved.', ['Try again', async () => { note('pages'); clearPages(); const d = doc; await Promise.all(d.pictures.map(p => loadPicture(d.id, p))); layout(); }]);
  },
};

/** Gives the PDF to the person: the share menu on a phone, a download on a computer. */
async function hand(file) {
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (error) { if (error.name === 'AbortError') return; }
  }
  const link = lab.el('a');
  link.href = URL.createObjectURL(file); link.download = file.name;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

/** Moves the pages to the place that is being written, worked out from the headings around it. */
let following;
function follow(now) {
  cancelAnimationFrame(following);
  following = requestAnimationFrame(() => {
    if (!view || !sheets.length || !$('pages').clientHeight) return;
    const all = text(), at = view.state.selection.main.head, last = sheets.at(-1).box, headings = [...all.matchAll(/^[ \t]*=+[ \t]+\S.*$/gm)].map(m => m.index);
    const height = i => { const s = sheets[Math.min(places[i][0], sheets.length) - 1]; return s.box.offsetTop + places[i][1] / s.size[1] * s.box.clientHeight; };
    const whole = headings.length === places.length, end = last.offsetTop + last.clientHeight * (sheets.length > 1 ? .5 : .9);
    const before = whole ? headings.findLastIndex(h => h <= at) : -1, next = whole ? before + 1 : 0;
    const from = before < 0 ? [0, 0] : [headings[before], height(before)], to = whole && next < headings.length ? [headings[next], height(next)] : [all.length, Math.max(end, from[1])];
    const y = from[1] + (to[1] - from[1]) * (at - from[0]) / Math.max(1, to[0] - from[0]);
    const box = $('pages'), top = box.scrollTop, tall = box.clientHeight;
    if (now || y < top + tall * .1 || y > top + tall * .8) box.scrollTo({ top: Math.max(0, y - tall * .35), behavior: now || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  });
}

// ---------- Buttons ----------

function menu(open) {
  $('menu-more').hidden = !open;
  $('more').setAttribute('aria-expanded', open);
  if (!open) $('delete').textContent = 'Delete';
}

/** Opens a new document that already has some text in it. */
function begin(content) {
  const id = newId();
  starting = content;
  if (!content) sessionStorage.setItem('write-new', id);
  location.hash = id;
}

$('new').addEventListener('click', () => begin(''));
$('example').addEventListener('click', () => begin(example));
$('back').addEventListener('click', e => { e.preventDefault(); location.hash = ''; });
$('pdf').addEventListener('click', () => { if (!view) return; wantPdf = true; $('pdf').disabled = true; maker.post({ do: 'pdf', ...job() }); });
$('more').addEventListener('click', () => menu($('menu-more').hidden));
document.addEventListener('pointerdown', e => { if (!e.target.closest('.more')) menu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('menu-more').hidden) { menu(false); $('more').focus(); } });
$('copy').addEventListener('click', async () => {
  if (!view) return;
  menu(false);
  const old = doc, content = text();
  if (!await save()) return;
  const id = newId();
  try { if (!(await send({ do: 'save', id, rev: 0, by: page, text: content.replace(/^(\s*=+\s+.+)$/m, '$1 (copy)'), title: titleOf(content) + ' (copy)', from: old.id })).ok) throw 0; location.hash = id; }
  catch { note('do', 'The copy could not be made. Please try again.', ['Close', () => note('do')]); }
});
$('delete').addEventListener('click', async () => {
  if (!doc) return;
  if ($('delete').textContent === 'Delete') { $('delete').textContent = 'Delete for good'; return; }
  const d = doc;
  menu(false);
  clearTimeout(saving);
  await busy;
  try {
    if (d.rev && !(await send({ do: 'delete', id: d.id })).ok) throw 0;
    drafts.set(d.id, null);
    d.saved = view ? text() : '';   // nothing left to save
    location.hash = '';
  } catch { note('do', 'The document could not be deleted. Please try again.', ['Close', () => note('do')]); }
});
document.querySelectorAll('[data-add]').forEach(b => {
  b.addEventListener('pointerdown', e => e.preventDefault());   // the keyboard of a phone stays open
  b.addEventListener('click', () => { if (phone.matches) tab('text'); add(b.dataset.add); });
});
$('file').addEventListener('change', () => { const [file] = $('file').files; $('file').value = ''; if (file && view) addPicture(file); });
for (const t of ['text', 'pages']) $('tab-' + t).addEventListener('click', () => { tab(t); if (t === 'pages') { view?.contentDOM.blur(); sheets.forEach(draw); follow(true); } });
document.querySelector('.desk .tabs').addEventListener('keydown', e => { if (/^Arrow(Left|Right)$/.test(e.key)) { const next = $('desk').dataset.show === 'text' ? 'pages' : 'text'; $('tab-' + next).click(); $('tab-' + next).focus(); } });
$('share')?.addEventListener('click', async () => {
  const url = $('share').dataset.link;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) return navigator.share({ url }).catch(() => {});
  try { await navigator.clipboard.writeText(url); $('share').textContent = 'Private link copied. Open it on the other device'; } catch { $('share').textContent = url; }
  setTimeout(() => { $('share').textContent = 'Open on another device'; }, 6000);
});
/** Signs this device out of all private pages. */
async function sendOut() {
  const answer = await fetch('/signin/', { method: 'POST', body: new URLSearchParams({ do: 'out' }) });
  if (!answer.ok) throw new Error('still signed in');
  ['coaching/desk', 'running', 'write', 'shopping'].forEach(page => lab.signedIn(page, false));
  try { localStorage.removeItem('shopping'); } catch {}
}
$('out').addEventListener('click', async () => {
  const sure = 'Sign out and lose unsaved text';
  if ($('out').textContent !== sure) { await sendDrafts(); if (drafts.all().length) { $('out').textContent = sure; return; } }
  try { await sendOut(); drafts.all().forEach(id => drafts.set(id, null)); location.reload(); } catch {} });

// The keyboard of a phone covers part of the page. The desk takes only the part that is left
const visible = window.visualViewport;
function fit() { $('desk').style.setProperty('--tall', visible.height + 'px'); $('desk').style.setProperty('--from', visible.offsetTop + 'px'); }
if (visible) { visible.addEventListener('resize', fit); visible.addEventListener('scroll', fit); fit(); }

// ---------- Where are we? The address decides ----------

let shown = null, turn = 0;   // turn counts the changes, so that a slow one notices when it is no longer wanted
function route() {
  if (location.hash.startsWith('#key=')) window.history.replaceState(null, '', '/write/');   // already signed in
  const id = location.hash.match(/^#([0-9a-f]{12})$/)?.[1] ?? '';
  if (id === shown) return;
  shown = id;
  turn++;
  id ? openDocument(id) : showList();
}
addEventListener('hashchange', route);
route();

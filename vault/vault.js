// The page of the vault: setting up, unlocking, the list of documents, adding and showing them.
// The main key and everything readable exist only in the memory of this open page. Locking reloads it.
import { PART, cleanRecovery, fromPassword, fromRecovery, hex, keysOf, lockWithPassword, lockWithRecovery, mainKey, newRecovery, openIndex, openPart, random, sealIndex, sealPart } from './crypto.js?v=1';
import { readBackup } from './backup.js?v=1';

const { el, num } = lab;
const $ = id => document.getElementById(id);
const IDLE = 10 * 60 * 1000, MAX = 150 * PART, SOON = 90;
const SAY = {
  wrong: 'This is not right. Please try again.',
  wait: 'Too many tries. Please wait 15 minutes.',
  full: 'The server has no room left, or could not save this.',
  link: 'This set-up link is not right.',
  exists: 'There is already a vault. Reload the page to open it.',
  gone: 'A part of this document is missing on the server.',
};

let token = null;       // shows the server that this page is signed in
let account = null;     // the locked forms of the main key
let keys = null;
let index = null;       // {files: [{id, name, ext, size, parts, category, until, note, at}]}
let rev = 0;
let backup = null;      // set while a backup file is open instead of the server's vault
let busy = 0;           // uploads that must not be interrupted

// ---------- The server ----------

class Problem extends Error {}
const UNSURE = 'It is not clear whether this was saved. Reload the page and try the new password first, then the old ';

async function send(url, options) {
  let answer;
  try { answer = await fetch(url, { cache: 'no-store', ...options, headers: { ...options.headers, ...(token && { 'X-Vault': token }) } }); } catch { throw new Problem('There is no connection. Please try again.'); }
  if (answer.ok) return answer;
  const { error } = await answer.json().catch(() => ({}));
  if (error === 'signed out') location.reload();
  throw Object.assign(new Problem(SAY[error] ?? 'Something went wrong on the server. Please try again.'), { code: error });
}

const ask = async data => (await send('api.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })).json();

/** Changes the list. If another device changed it meanwhile, the change is made again on the newer list. */
async function change(edit) {
  for (let tries = 0; ; tries++) {
    const next = structuredClone(index);
    edit(next.files);
    try {
      ({ rev } = await ask({ do: 'save', rev, index: await sealIndex(keys, next) }));
      index = next;
      return;
    } catch (error) {
      if (error.code !== 'changed elsewhere' || tries > 4) throw error;
      const newer = await ask({ do: 'index' });
      index = await openIndex(keys, newer.index);
      rev = newer.rev;
    }
  }
}

// ---------- Pages and forms ----------

function show(page) {
  $('wait').hidden = $('wait-backup').hidden = true;
  document.querySelectorAll('[data-page]').forEach(s => { s.hidden = s.dataset.page !== page; });
  document.querySelectorAll(`[data-page=${page}] .notice[role=alert]`).forEach(n => { n.hidden = true; });
  scrollTo(0, 0);
  if (matchMedia('(hover:hover)').matches) document.querySelector(`[data-page=${page}] input:not([type=file],[type=hidden],.trap)`)?.focus();
}

/** Runs what a form does, once at a time, and shows in the form what went wrong. */
function form(id, action) {
  const f = $(id), notice = f.querySelector('.notice');
  f.addEventListener('submit', async event => {
    event.preventDefault();
    const button = event.submitter ?? f.querySelector('.button');
    if (button.disabled) return;
    button.disabled = true;
    notice.hidden = true;
    try { await action(); } catch (error) {
      if (!(error instanceof Problem)) console.error(error);
      notice.textContent = error instanceof Problem ? error.message : 'Something went wrong. Please try again.';
      notice.hidden = false;
    }
    button.disabled = false;
  });
}

const empty = (...ids) => ids.forEach(id => { $(id).value = ''; });

// ---------- Setting up, and new passwords and recovery keys ----------

// What the two pages are being used for: {main, create, with, password}
let setup = null;

function choosePassword(title, words) {
  $('password-title').textContent = title;
  $('password-text').textContent = words;
  empty('new-password', 'repeat');
  show('password');
}

form('password-form', async () => {
  const password = $('new-password').value;
  if (password.length < 14) throw new Problem('Please use at least 14 characters.');
  if (password !== $('repeat').value) throw new Problem('The two passwords are not the same.');
  if (setup.create) {
    setup.password = password;
    showRecovery('Create vault');
  } else {
    const locked = await lockWithPassword(setup.main, password);
    let made;
    // If the answer got lost, the server may have the new password already. Only a reload can tell
    try { made = await ask({ do: 'new password', with: setup.with, ...locked }); } catch (error) { throw error.code && error.code !== 'wrong' ? error : new Problem(UNSURE + 'password.'); }
    await start(made, setup.main);
    message('Your new password works from now on. All other devices are locked.');
  }
  empty('new-password', 'repeat');
});

function showRecovery(button) {
  setup.recovery = newRecovery();
  $('key').textContent = setup.recovery;
  $('recovery-done').textContent = button;
  empty('last');
  show('recovery');
}

form('recovery-form', async () => {
  if (cleanRecovery($('last').value) !== setup.recovery.slice(-4)) throw new Problem('These are not the last 4 characters of the key above.');
  const locked = await lockWithRecovery(setup.main, setup.recovery);
  if (setup.create) {
    const made = await ask({ do: 'set up', setup: setup.create, ...await lockWithPassword(setup.main, setup.password), ...locked, index: await sealIndex(await keysOf(setup.main), { files: [] }) });
    await start(made, setup.main);
  } else {
    let made;
    try { made = await ask({ do: 'new recovery key', with: setup.with, ...locked }); } catch (error) { throw error.code ? error : new Problem('The connection was lost, so either key may be the right one. Keep both, reload the page, open the vault with your password and make a new key.'); }
    await start(made, setup.main);
    message('Your new recovery key works from now on. Throw the old one away.');
  }
  $('key').textContent = '';
});

$('copy-key').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(setup.recovery); $('copy-key').textContent = 'Copied'; } catch { getSelection().selectAllChildren($('key')); }
  setTimeout(() => { $('copy-key').textContent = 'Copy'; }, 2500);
});
$('print-key').addEventListener('click', () => print());

// ---------- Unlocking ----------

let byRecovery = false;

function way(recovery) {
  byRecovery = recovery;
  $('by-password').hidden = recovery;
  $('by-recovery').hidden = !recovery;
  $('password').required = !recovery;
  $('recovery').required = recovery;
  $('other-way').textContent = recovery ? 'Use the password' : 'Use the recovery key';
}
$('other-way').addEventListener('click', () => { way(!byRecovery); $(byRecovery ? 'recovery' : 'password').focus(); });

form('open-form', async () => {
  const from = backup?.account ?? await ask({ do: 'start' });
  const by = byRecovery ? await fromRecovery($('recovery').value) : await fromPassword($('password').value, from.salt, from.rounds);
  const opened = backup ?? await ask({ do: 'open', proof: by.proof });
  let main;
  try { main = await mainKey(opened.account, by); } catch { throw new Problem(SAY.wrong); }
  empty('password', 'recovery');
  await start(opened, main);
  if (byRecovery && !backup) {
    setup = { main, with: by.proof };
    choosePassword('Choose a new password', 'Your recovery key is right. It stays the same and keeps working.');
  }
});

/** Shows the documents. */
async function start(opened, main) {
  keys = await keysOf(main);
  index = await openIndex(keys, opened.index);
  account = opened.account;
  if (!backup) { token = opened.token; rev = opened.rev; }
  if (setup) setup = null;
  $('token').value = token ?? '';
  $('lock').hidden = false;
  for (const id of ['add', 'more']) $(id).hidden = !!backup;
  $('documents-title').textContent = backup ? 'Your backup' : 'Your documents';
  $('message').hidden = true;
  list();
  show('documents');
  used();
  if (!backup) tidy().catch(() => {});
}

/** Removes what interrupted uploads left behind more than a day ago. The list is loaded after the names of the leftovers, so it cannot be older than them. */
async function tidy() {
  const { ids } = await ask({ do: 'old files' });
  if (!ids.length) return;
  const named = new Set((await openIndex(keys, (await ask({ do: 'index' })).index)).files.map(f => f.id));
  for (const id of ids) if (!named.has(id)) await ask({ do: 'delete', id });
}

document.querySelectorAll('[data-backup]').forEach(b => b.addEventListener('click', () => $('backup-file').click()));
$('backup-file').addEventListener('change', async () => {
  const file = $('backup-file').files[0];
  if (!file) return;
  const notice = document.querySelector('[data-page]:not([hidden]) .notice') ?? $('wait');
  try {
    backup = await readBackup(file);
    way(byRecovery);
    show('locked');
    $('locked-title').textContent = 'Open your backup';
    $('locked-text').textContent = 'Use the password or recovery key from the day of this backup. You can look at the documents and download them. The vault itself stays as it is.';
  } catch (error) { notice.textContent = error.message; notice.hidden = false; }
  empty('backup-file');
});

// ---------- Locking ----------

async function lock() {
  if (token) await Promise.race([ask({ do: 'lock' }).catch(() => {}), new Promise(done => setTimeout(done, 1500))]);
  location.reload();
}
$('lock').addEventListener('click', () => { if (!busy) lock(); });

let last = Date.now();
for (const type of ['pointerdown', 'keydown', 'scroll', 'wheel']) addEventListener(type, () => { if (!expired()) last = Date.now(); }, { passive: true, capture: true });
const expired = () => (keys || setup) && !busy && Date.now() - last > IDLE;
const checkIdle = () => { if (expired()) lock(); };
setInterval(checkIdle, 5000);
document.addEventListener('visibilitychange', checkIdle);
addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
addEventListener('beforeunload', event => { if (busy) event.preventDefault(); });

// ---------- The list ----------

const size = bytes => bytes < 1024 ** 2 ? num(Math.max(1, bytes / 1024)) + ' KB' : num(bytes / 1024 ** 2, 1) + ' MB';
const day = date => date.split('-').reverse().join('.');
const today = () => new Date().toLocaleDateString('sv-SE');
const daysLeft = date => Math.round((Date.parse(date) - Date.parse(today())) / 86400000);
const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function validity(file) {
  if (!file.until) return null;
  const left = daysLeft(file.until);
  if (left < 0) return { words: 'Expired on ' + day(file.until), soon: true };
  if (left > SOON) return { words: 'Valid until ' + day(file.until) };
  return { words: left === 0 ? 'Expires today' : left === 1 ? 'Expires tomorrow' : `Expires in ${left} days`, soon: true };
}

function row(file) {
  const valid = validity(file);
  const button = el('button', 'document', el('span', '', el('b', '', file.name), el('small', '', [file.ext.toUpperCase(), size(file.size), 'added ' + day(file.at)].filter(Boolean).join(', '))));
  button.type = 'button';
  button.dataset.id = file.id;
  if (valid) button.append(el('span', valid.soon ? 'valid soon' : 'valid', valid.words));
  button.addEventListener('click', () => view(file));
  return el('li', '', button);
}

function list() {
  const words = plain($('search').value).split(/\s+/).filter(Boolean);
  const found = index.files.filter(f => { const all = plain([f.name, f.ext, f.category, f.note].join(' ')); return words.every(w => all.includes(w)); });
  found.sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }));
  const soon = found.filter(f => validity(f)?.soon).sort((a, b) => a.until < b.until ? -1 : 1);
  const groups = [['Needs renewing', soon], ...Array.from($('category').options, o => [o.value, found.filter(f => f.category === o.value && !soon.includes(f))])];
  $('list').replaceChildren(...groups.filter(([, files]) => files.length).map(([name, files]) => el('section', 'group', el('h2', '', name), el('ul', '', ...files.map(row)))));
  $('search-field').hidden = !index.files.length;
  $('empty').hidden = found.length > 0;
  $('empty').textContent = index.files.length ? 'Nothing found.' : 'Nothing here yet. Add your first document, such as a certificate or a contract, and keep the original too.';
}
$('search').addEventListener('input', list);

function used() {
  const n = index.files.length;
  $('used').textContent = n ? `${num(n)} ${n === 1 ? 'document' : 'documents'}, ${size(index.files.reduce((sum, f) => sum + f.size, 0))}. Download a backup now and then, and keep it somewhere else.` : '';
}

function message(words) {
  $('message').textContent = words;
  $('message').hidden = !words;
}

// ---------- Adding, changing and deleting ----------

let chosen = [];        // files to add
let current = null;     // the document that is open

function details(title, file) {
  const one = !!file;
  $('details-title').textContent = title;
  $('details').querySelectorAll('[data-one]').forEach(f => { f.hidden = !one; });
  $('name').required = one;
  $('name').value = file?.name ?? '';
  $('category').value = file?.category ?? 'Personal';
  $('until').value = file?.until ?? '';
  $('note').value = file?.note ?? '';
  $('delete').hidden = !current;
  $('sure').hidden = true;
  $('details-form').querySelector('.notice').hidden = true;
  $('progress').hidden = true;
  $('chosen').replaceChildren(...(chosen.length > 1 ? chosen.map(f => el('li', '', `${f.name}, ${size(f.size)}`)) : []));
  $('details').showModal();
}

const nameOf = file => { const m = /^(.+)\.([A-Za-z0-9]{1,8})$/.exec(file.name); return m ? { name: m[1], ext: m[2].toLowerCase() } : { name: file.name, ext: '' }; };

function add(files) {
  files = [...files];
  if (!files.length || busy || document.querySelector('dialog[open]')) return;
  message('');
  const big = files.find(f => f.size > MAX), none = files.find(f => !f.size);
  if (big) return message(`“${big.name}” is too large. One document can have up to ${num(MAX / 1024 ** 2)} MB.`);
  if (none) return message(`“${none.name}” is empty or a folder.`);
  chosen = files;
  current = null;
  details(files.length === 1 ? 'Add a document' : `Add ${num(files.length)} documents`, files.length === 1 ? { name: nameOf(files[0]).name } : null);
}

$('add').addEventListener('click', () => $('files').click());
$('files').addEventListener('change', () => { add($('files').files); empty('files'); });
addEventListener('dragover', event => event.preventDefault());
addEventListener('drop', event => { event.preventDefault(); if (keys && !backup && !document.querySelector('[data-page=documents]').hidden) add(event.dataTransfer.files); });

async function upload(source, extra, progress) {
  const file = { id: hex(random(12)), ...nameOf(source), size: source.size, parts: Math.ceil(source.size / PART), at: today(), ...extra };
  try {
    for (let n = 0; n < file.parts; n++) {
      progress(n / file.parts);
      const bytes = new Uint8Array(await source.slice(n * PART, (n + 1) * PART).arrayBuffer());
      const sealed = await sealPart(keys, file, n, bytes);
      const store = () => send(`api.php?file=${file.id}&part=${n}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: sealed });
      // One short loss of connection should not end a long upload
      try { await store(); } catch (error) { if (error.code) throw error; await new Promise(done => setTimeout(done, 1500)); await store(); }
    }
  } catch (error) {
    ask({ do: 'delete', id: file.id }).catch(() => {});
    throw error;
  }
  // From here on the list may already name the file, even if the answer gets lost. So its parts stay
  await change(files => { if (!files.some(f => f.id === file.id)) files.push(file); });
}

form('details-form', async () => {
  const category = $('category').value;
  const one = { name: $('name').value.trim(), until: $('until').value, note: $('note').value.trim() };
  if ($('name').required && !one.name) throw new Problem('Please enter a name.');
  busy++;
  $('cancel').disabled = $('delete').disabled = true;
  try {
    if (current) {
      const { id } = current;
      await change(files => { const f = files.find(f => f.id === id); if (!f) throw new Problem('This document was deleted on another device.'); Object.assign(f, one, { category }); });
    } else {
      const all = chosen.length;
      $('progress').hidden = false;
      while (chosen.length) {
        const n = all - chosen.length;
        await upload(chosen[0], { category, until: '', note: '', ...($('name').required && one) }, done => { $('progress').textContent = (all > 1 ? `${num(n + 1)} of ${num(all)}: ` : '') + `${num(done * 100)}% encrypted and saved`; });
        chosen.shift();
      }
    }
    $('details').close();
  } finally {
    busy--;
    last = Date.now();
    $('progress').hidden = true;
    $('cancel').disabled = $('delete').disabled = false;
    list();
    used();
    if (current) document.querySelector(`[data-id="${current.id}"]`)?.focus();
  }
});

$('cancel').addEventListener('click', () => $('details').close());
$('details').addEventListener('cancel', event => { if (busy) event.preventDefault(); });
$('delete').addEventListener('click', async () => {
  $('sure').hidden = false;
  $('really').focus();
});
$('really').addEventListener('click', async () => {
  const { id } = current, notice = $('details-form').querySelector('.notice');
  $('really').disabled = true;
  try {
    // First the list, then the parts: a lost connection then never leaves a document that cannot be opened
    await change(files => { const at = files.findIndex(f => f.id === id); if (at >= 0) files.splice(at, 1); });
    await ask({ do: 'delete', id }).catch(() => {});
    $('details').close();
  } catch (error) { notice.textContent = error.message; notice.hidden = false; }
  $('really').disabled = false;
  list();
  used();
});

// ---------- Showing ----------

async function content(file, progress) {
  const parts = [];
  for (let n = 0; n < file.parts; n++) {
    progress?.(n / file.parts);
    const sealed = backup ? await backup.part(file.id, n) : new Uint8Array(await (await send(`api.php?file=${file.id}&part=${n}`, {})).arrayBuffer());
    try { parts.push(await openPart(keys, file, n, sealed)); } catch { throw new Problem('This document is damaged or was changed on the server.'); }
  }
  return parts;
}

// Only these are shown. Anything else could run as a program inside this page, so it can only be downloaded
const PICTURES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic', heif: 'image/heif' };
let shown = null;       // {file, parts, end}

async function view(file) {
  const now = shown = { file, parts: null, end: [] };
  current = file;
  const body = $('viewer-body'), status = el('p', 'quiet', 'Opening …');
  status.setAttribute('role', 'status');
  $('viewer-title').textContent = file.name;
  $('edit').hidden = !!backup;
  $('download').disabled = true;
  body.replaceChildren(status);
  $('viewer').showModal();
  try {
    now.parts = await content(file, done => { if (done) status.textContent = `${num(done * 100)}%`; });
    if (shown !== now) return;
    $('download').disabled = false;
    const no = why => status.replaceChildren(why + ' Use Download to open it in another app.');
    if (PICTURES[file.ext]) {
      const url = URL.createObjectURL(new Blob(now.parts, { type: PICTURES[file.ext] }));
      now.end.push(() => URL.revokeObjectURL(url));
      const picture = el('img');
      picture.alt = file.name;
      picture.src = url;
      await picture.decode().then(() => { if (shown === now) body.replaceChildren(picture); }, () => no('This browser cannot show the picture.'));
    } else if (file.ext === 'pdf') await pages(now, body).catch(error => { console.error(error); no('This PDF cannot be shown here.'); body.replaceChildren(status); });
    else if (['txt', 'md', 'csv'].includes(file.ext) && file.size < 2e6) body.replaceChildren(el('pre', '', await new Blob(now.parts).text()));
    else no('This kind of file cannot be shown here.');
  } catch (error) {
    if (shown !== now) return;
    if (!(error instanceof Problem)) console.error(error);
    status.textContent = error instanceof Problem ? error.message : 'Something went wrong. Please try again.';
  }
}

/** Draws the pages of a PDF when they come into view, and drops those far away again. */
async function pages(now, body) {
  const pdf = await import('/coaching/engine/pdf.js?v=1');
  pdf.GlobalWorkerOptions.workerSrc = '/coaching/engine/pdf.worker.js?v=1';
  const task = pdf.getDocument({ data: new Uint8Array(await new Blob(now.parts).arrayBuffer()), wasmUrl: '/coaching/engine/wasm/', standardFontDataUrl: '/coaching/engine/fonts/', isEvalSupported: false });
  now.end.push(() => task.destroy());
  const file = await task.promise;
  const first = await file.getPage(1);
  if (shown !== now) return;
  const papers = Array.from({ length: file.numPages }, (_, i) => { const p = el('div', 'paper'); p.setAttribute('role', 'img'); p.setAttribute('aria-label', `Page ${i + 1} of ${file.numPages}`); return p; });
  const shape = (paper, page) => { const v = page.getViewport({ scale: 1 }); paper.style.aspectRatio = `${v.width}/${v.height}`; };
  papers.forEach(p => shape(p, first));
  body.replaceChildren(...papers);
  const near = new Set();
  const watch = new IntersectionObserver(entries => entries.forEach(async ({ target, isIntersecting }) => {
    if (!isIntersecting) { near.delete(target); target.replaceChildren(); return; }
    near.add(target);
    const page = await file.getPage(papers.indexOf(target) + 1);
    shape(target, page);
    const wide = page.getViewport({ scale: 1 }).width;
    const viewport = page.getViewport({ scale: Math.min(target.clientWidth * Math.min(devicePixelRatio, 2), 2400) / wide });
    const canvas = el('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvas, viewport }).promise;
    if (near.has(target)) target.replaceChildren(canvas);
  }), { root: body, rootMargin: '600px' });
  papers.forEach(p => watch.observe(p));
  now.end.push(() => watch.disconnect());
}

$('viewer').addEventListener('close', () => {
  shown?.end.forEach(end => end());
  shown = null;
  $('viewer-body').replaceChildren();
});
$('close').addEventListener('click', () => $('viewer').close());
$('edit').addEventListener('click', () => { const file = current; $('viewer').close(); chosen = []; details('Edit', file); });
$('download').addEventListener('click', () => {
  const { file, parts } = shown, link = el('a');
  link.href = URL.createObjectURL(new Blob(parts, { type: 'application/octet-stream' }));
  link.download = file.name + (file.ext && '.' + file.ext);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
});

// ---------- Password and recovery key ----------

let after = null;
function confirm(title, then) {
  $('confirm-title').textContent = title;
  $('confirm-form').querySelector('.notice').hidden = true;
  empty('current');
  after = then;
  $('confirm').showModal();
}
form('confirm-form', async () => {
  const by = await fromPassword($('current').value, account.salt, account.rounds);
  let main;
  try { main = await mainKey(account, by); } catch { throw new Problem('This password is not right.'); }
  empty('current');
  $('confirm').close();
  setup = { main, with: by.proof };
  after();
});
// Asks first whether the page is still signed in. Otherwise the browser would leave it for an error
$('backup-form').addEventListener('submit', async event => {
  event.preventDefault();
  try { await ask({ do: 'index' }); $('backup-form').submit(); } catch (error) { message(error.message); }
});
$('confirm-cancel').addEventListener('click', () => $('confirm').close());
$('change-password').addEventListener('click', () => confirm('Change password', () => choosePassword('Choose a new password', 'Your documents and your recovery key stay the same.')));
$('change-recovery').addEventListener('click', () => confirm('New recovery key', () => showRecovery('Use this key')));

// ---------- Start ----------

document.querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => { lab.look(b.dataset.set); try { localStorage.setItem('aaronlab-theme', b.dataset.set); } catch {} }));
lab.look(document.documentElement.dataset.theme);

try {
  const link = new URLSearchParams(location.hash.slice(1)).get('setup');
  if (location.hash) history.replaceState(null, '', location.pathname);
  if (!crypto.subtle) throw new Problem('Encryption only works over a secure connection. Open https://vault.aaronlab.de.');
  const { made } = await ask({ do: 'start' });
  if (made) { way(false); show('locked'); }
  else if (!link) show('none');
  else {
    await ask({ do: 'may set up', setup: link });
    setup = { main: random(32), create: link };
    choosePassword('Create your vault', 'Choose a password that you use nowhere else. Your device encrypts everything with it, so nobody can reset it for you.');
  }
} catch (error) {
  $('wait').textContent = error instanceof Problem ? error.message : 'This browser is too old for the vault.';
  if (!(error instanceof Problem)) console.error(error);
  $('wait-backup').hidden = !crypto.subtle;
}

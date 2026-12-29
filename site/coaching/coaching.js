// Header, private links, drafts and the file picker of the coaching section. Without this script the forms still work.
// The menu knows on which devices Aaron is signed in. The desk and /signin/ say so; signing out comes back with ?out
const desk = document.currentScript.dataset.desk;
if (desk) lab.signedIn('coaching/desk', desk === 'open');
if (desk === 'open') ['running', 'write', 'shopping'].forEach(page => lab.signedIn(page, true));
if (desk && new URLSearchParams(location.search).has('out')) {
  ['running', 'write', 'shopping'].forEach(page => lab.signedIn(page, false));
  try { localStorage.removeItem('shopping'); } catch {}   // the list that /shopping/ keeps on the device
  history.replaceState(null, '', location.pathname);
}
lab.header();
// Codes and files only travel encrypted
if (location.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(location.hostname)) location.protocol = 'https:';

document.addEventListener('DOMContentLoaded', () => {
  const german = document.documentElement.lang === 'de';
  const say = (de, en) => german ? de : en;

  // The key of a private link comes after the #, so it never shows up in the server's log.
  // It is sent once, and then this device is remembered
  const openLink = () => {
    if (!location.hash.startsWith('#key=')) return false;
    const form = lab.el('form');
    form.method = 'post';
    form.action = location.pathname + location.search;
    form.hidden = true;
    for (const [name, value] of [['do', 'open'], ['key', location.hash.slice(5)]]) {
      const field = lab.el('input');
      field.type = 'hidden'; field.name = name; field.value = value;
      form.append(field);
    }
    history.replaceState(null, '', location.pathname + location.search);
    document.body.append(form);
    form.submit();
    return true;
  };
  // The page may already be open when the link is
  addEventListener('hashchange', openLink);
  if (openLink()) return;

  // Opens the question that a link on this page points to
  const reveal = () => { const item = /^#q\d+$/.test(location.hash) && document.querySelector(location.hash); if (item) { item.open = true; item.scrollIntoView() } };
  addEventListener('hashchange', reveal);
  reveal();
  const wanted = new URLSearchParams(location.search).get('t');
  if (/^\d+$/.test(wanted ?? '')) document.getElementById('q' + wanted)?.scrollIntoView();

  // Shares a private link on a phone, copies it on a computer
  document.querySelectorAll('[data-share]').forEach(button => button.addEventListener('click', async () => {
    const url = button.dataset.share, text = button.textContent;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return navigator.share({ url }).catch(() => {});
    try { await navigator.clipboard.writeText(url); button.textContent = 'Copied' }
    catch { button.textContent = url }
    setTimeout(() => button.textContent = text, 4000);
  }));

  // Text is kept in this browser until the form has arrived
  const drafts = {
    get(name) { try { return JSON.parse(localStorage.getItem('abitur-' + name)) || {} } catch { return {} } },
    set(name, value) { try { value ? localStorage.setItem('abitur-' + name, JSON.stringify(value)) : localStorage.removeItem('abitur-' + name) } catch {} },
  };
  // After a form arrived, the page it leads to clears its draft
  if (new URLSearchParams(location.search).has('sent') || new URLSearchParams(location.search).has('hop')) {
    const clean = new URLSearchParams(location.search);
    if (clean.has('sent')) try { drafts.set(sessionStorage.getItem('abitur-sent')); sessionStorage.removeItem('abitur-sent') } catch {}
    clean.delete('sent'); clean.delete('hop');
    history.replaceState(null, '', location.pathname + (clean.size ? '?' + clean : ''));
  }
  // Signing out also removes the texts, in case someone else uses this device
  document.querySelector('[value=out]')?.addEventListener('click', () => {
    try { Object.keys(localStorage).filter(k => k.startsWith('abitur-')).forEach(k => localStorage.removeItem(k)) } catch {}
  });

  document.querySelectorAll('form[data-draft]').forEach(form => {
    const name = form.dataset.draft, fields = () => [...form.elements].filter(f => f.name && f.name !== 'extra' && !['file', 'hidden', 'submit', 'password'].includes(f.type));
    const saved = drafts.get(name);
    fields().forEach(f => {
      if (!(f.name in saved)) return;
      if (!f.value && !(f.type === 'date' && saved[f.name] < f.min)) f.value = saved[f.name];
    });
    const keep = () => drafts.set(name, Object.fromEntries(fields().map(f => [f.name, f.value])));
    form.addEventListener('input', keep);

    const picker = form.querySelector('[type=file]'), button = form.querySelector('[type=submit],button[name=do]');
    const files = picker && filePicker(picker);
    let sending = false;
    form.addEventListener('submit', event => {
      // A second press while the files are on their way does nothing; the button keeps its value for the server
      if (sending || files?.busy()) return event.preventDefault();
      sending = true;
      try { sessionStorage.setItem('abitur-sent', name) } catch {}
      button.dataset.text = button.textContent;
      button.textContent = form.dataset.busy;
      button.setAttribute('aria-disabled', 'true');
    });
    addEventListener('pageshow', event => {
      if (!event.persisted || !sending) return;
      sending = false;
      button.textContent = button.dataset.text;
      button.removeAttribute('aria-disabled');
    });
  });

  // Collects files over several picks, makes large photos smaller and lets people remove one again
  function filePicker(input) {
    const list = input.closest('.field').querySelector('.picked'), max = +input.dataset.max;
    let chosen = [], working = 0;
    const mb = bytes => bytes < 1048576 ? lab.num(Math.max(1, bytes / 1024)) + ' KB' : lab.num(bytes / 1048576, 1) + ' MB';
    const draw = (problem = '') => {
      const bag = new DataTransfer();
      chosen.forEach(f => bag.items.add(f));
      input.files = bag.files;
      list.replaceChildren(...chosen.map((f, i) => {
        const remove = lab.el('button', '', say('Entfernen', 'Remove'));
        remove.type = 'button';
        remove.setAttribute('aria-label', say(`${f.name} entfernen`, `Remove ${f.name}`));
        remove.addEventListener('click', () => { chosen.splice(i, 1); draw(); input.focus() });
        return lab.el('li', '', lab.el('span', '', f.name, ' ', lab.el('small', '', mb(f.size))), remove);
      }));
      if (working) list.append(lab.el('li', 'quiet', say('Fotos werden vorbereitet …', 'Preparing photos …')));
      if (problem) list.append(lab.el('li', 'notice', problem));
    };
    input.addEventListener('change', async () => {
      const added = [...input.files];
      working++; draw();
      let problem = '';
      for (const original of added) {
        const file = await smaller(original);
        if (!input.dataset.ends.split(',').some(end => file.name.toLowerCase().endsWith(end))) problem = say(`${file.name} geht hier nicht. Es gehen PDFs und Fotos.`, `${file.name} does not work here. PDFs and photos do.`);
        else if (chosen.length >= max) problem = say(`Es gehen höchstens ${max} Dateien auf einmal.`, `At most ${max} files at once.`);
        else if (file.size > +input.dataset.one) problem = say(`${file.name} ist zu groß. Es gehen bis zu ${mb(+input.dataset.one)}.`, `${file.name} is too large. The limit is ${mb(+input.dataset.one)}.`);
        else if (chosen.reduce((sum, f) => sum + f.size, file.size) > +input.dataset.all) problem = say('Die Dateien sind zusammen zu groß.', 'The files are too large together.');
        else chosen.push(file);
      }
      working--; draw(problem);
    });
    return { busy: () => working > 0 };
  }

  // Phone photos of a page are often 5 MB; 2.400 pixels are plenty to read them
  async function smaller(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 1.5e6) return file;
    try {
      const picture = await createImageBitmap(file, { imageOrientation: 'from-image' });
      const scale = Math.min(1, 2400 / Math.max(picture.width, picture.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(picture.width * scale);
      canvas.height = Math.round(picture.height * scale);
      const paint = canvas.getContext('2d');
      paint.fillStyle = 'white';
      paint.fillRect(0, 0, canvas.width, canvas.height);
      paint.drawImage(picture, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(done => canvas.toBlob(done, 'image/jpeg', .85));
      return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
    } catch { return file }
  }
});

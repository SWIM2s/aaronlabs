// Editing a file on the desk: opens it with mark.js, keeps unsent work in this browser, sends the result back.
const desk = document.getElementById('desk'), area = document.getElementById('area'), send = document.getElementById('send');
const { t, seen, key, name } = desk.dataset;
const note = document.getElementById('note'), to = document.getElementById('to');
const say = text => { note.firstElementChild.textContent = text ?? ''; note.hidden = !text && to.hidden; };

// Unsent work. It is removed when the file is sent, or by signing out on the desk
const draft = {
  get() { try { return JSON.parse(localStorage.getItem('abitur-edit-' + key)); } catch { return null; } },
  set(value) { try { value ? localStorage.setItem('abitur-edit-' + key, JSON.stringify(value)) : localStorage.removeItem('abitur-edit-' + key); } catch {} },
};

let editor, saving, sending = false;
/** The editor calls this after every change. */
function changed() {
  send.disabled = sending || !editor?.dirty();
  clearTimeout(saving);
  saving = setTimeout(keep, 400);
}
const keep = () => { clearTimeout(saving); if (editor && !sending) draft.set(editor.dirty() ? editor.keep() : null); };
addEventListener('pagehide', keep);
document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });

const icon = document.querySelectorAll('[data-do]');
icon.forEach(b => {
  b.addEventListener('pointerdown', e => e.preventDefault());   // the text keeps its cursor, and a phone its keyboard
  // A quick tap right after a stroke gives no click on a phone, so touch counts when the finger lifts
  let lifted = 0;
  b.addEventListener('pointerup', e => {
    if (e.pointerType === 'mouse' || !b.contains(document.elementFromPoint(e.clientX, e.clientY))) return;
    lifted = Date.now();
    editor?.do(b.dataset.do);
  });
  b.addEventListener('click', e => { if (e.detail && Date.now() - lifted < 700) return; editor?.do(b.dataset.do, !e.detail); });
});
/** Shows which tools are on. */
const press = on => icon.forEach(b => { if (b.dataset.do in on) b.setAttribute('aria-pressed', on[b.dataset.do]); });

(async () => {
  try {
    const answer = await fetch(`/coaching/?t=${t}&file=${key}`);
    if (!answer.ok || answer.redirected) throw new Error('load');
    const bytes = new Uint8Array(await answer.arrayBuffer());
    const { open } = await import('./mark.js?v=1');
    const before = draft.get();
    editor = await open({ area, bytes, name, before, changed, press, say });
    send.disabled = !editor.dirty();
    say(before && editor.dirty() ? 'Your changes from last time are still here. They are not sent yet.' : null);
    if (before) setTimeout(() => say(), 6000);
  } catch (error) {
    console.error(error);
    say(error.plain ?? (error.message === 'load' || error instanceof TypeError ? 'The file could not be loaded. Please check your connection and open it again.' : 'This file can’t be opened here. It may be damaged.'));
  }
})();

// One press sends. Only when the question came without an email address, it is asked for first
send.addEventListener('click', () => {
  if (desk.dataset.mail) return deliver();
  to.hidden = false; say('This question came without an email address.'); to.elements.mail.focus();
});
to.addEventListener('submit', e => { e.preventDefault(); desk.dataset.mail = to.elements.mail.value; to.hidden = true; say(); deliver(); });

async function deliver() {
  if (!editor || sending) return;
  sending = true; send.disabled = true; send.textContent = 'Sending …';
  try {
    draft.set(editor.keep());
    const file = await editor.file();
    if (file.size > Number(desk.dataset.max)) throw Object.assign(new Error('size'), { plain: 'The edited file is too large to send.' });
    const form = new FormData();
    for (const [k, v] of [['do', 'answer'], ['t', t], ['seen', seen], ['text', ''], ['mail', desk.dataset.mail]]) form.append(k, v);
    form.append('files[]', file, file.name);
    const answer = await fetch('/coaching/desk/', { method: 'POST', body: form });
    // The desk leads to ?sent when the answer has arrived. Otherwise its page says what went wrong
    if (!new URL(answer.url).searchParams.has('sent')) {
      const page = new DOMParser().parseFromString(await answer.text(), 'text/html');
      throw Object.assign(new Error('board'), { plain: page.querySelector('.notice')?.textContent ?? 'The desk did not take the file. Please open the desk again; your changes are kept on this device.' });
    }
    draft.set(null);
    location.replace(answer.url);
  } catch (error) {
    console.error(error);
    sending = false; send.disabled = false; send.textContent = 'Send back';
    say(error.plain ?? (error instanceof TypeError ? 'There is no connection right now. Your changes are kept on this device, so please try again later.' : 'The edited file could not be made. Your changes are kept on this device.'));
  }
}

// The keyboard of a phone covers part of the page. The desk takes only the part that is left
const visible = window.visualViewport;
const fit = () => { if (visible.scale > 1.01) return; desk.style.setProperty('--tall', visible.height + 'px'); desk.style.setProperty('--from', visible.offsetTop + 'px'); };
if (visible) { visible.addEventListener('resize', fit); visible.addEventListener('scroll', fit); fit(); }

/** "Blatt.pdf" becomes "Blatt (bearbeitet).pdf". The name is in German, because the student reads it. */
export function editedName(name) {
  const stem = name.replace(/\.\w+$/, '').replace(/ \(bearbeitet\)$/, '');
  return `${stem} (bearbeitet).pdf`;
}

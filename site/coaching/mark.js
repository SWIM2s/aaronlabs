// Writes and draws on photos and PDFs. The original stays as it is underneath: a PDF keeps its own pages, text and links.
// All marks are measured in a page that is 1.000 units wide, so they fit at every zoom and in the finished file.
import { editedName } from './edit.js?v=1';

const PEN = 3, MARKER = 26, TEXT = 24, LINE = 1.3;
const COLOURS = ['--clay', '--leaf-text', '--ink'];   // from the light look, see .window in brand.css

export async function open({ area, bytes, name, before, changed, press, say }) {
  const isPdf = /\.pdf$/i.test(name);
  const colour = i => getComputedStyle(area).getPropertyValue(COLOURS[i]).trim();
  const source = isPdf ? await openPdf(bytes) : await openPhoto(bytes);
  await document.fonts.load('500 24px Figtree').catch(() => {});

  let items = before?.items ?? [], past = [], future = [], tool = 'move', pen = 0, zoom = 1, writing = null;
  const pages = source.pages.map(({ width, height }, i) => {
    const box = lab.el('div', 'paper'), base = lab.el('canvas'), over = lab.el('canvas');
    box.append(base, over);
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', `Page ${i + 1} of ${source.pages.length}`);
    base.width = base.height = over.width = over.height = 0;
    area.append(box);
    return { box, base, over, i, tall: height / width * 1000, near: false, drawn: 0 };
  });

  // ---------- Showing ----------

  const fitting = () => Math.min(area.clientWidth - (area.clientWidth < 640 ? 16 : 56), 900);
  const wide = () => Math.round(fitting() * zoom);
  function size() { for (const p of pages) { p.box.style.width = wide() + 'px'; p.box.style.height = wide() * p.tall / 1000 + 'px'; } }
  /** Pixels across a page. Phones refuse very large pictures, so there is a limit. */
  const pixels = p => Math.round(Math.min(wide() * Math.min(devicePixelRatio, 3), 3200, Math.sqrt(12e6 / (p.tall / 1000))));

  let queue = Promise.resolve();
  function show(p) {
    if (!p.near) { p.base.width = p.base.height = p.over.width = p.over.height = 0; p.drawn = 0; return; }
    const want = pixels(p);
    if (p.drawn !== want) queue = queue.then(async () => {
      if (!p.near || p.drawn === want || pixels(p) !== want) return;
      const canvas = lab.el('canvas');
      canvas.width = want; canvas.height = Math.round(want * p.tall / 1000);
      await source.draw(p.i, canvas);
      p.drawn = want;
      p.base.width = canvas.width; p.base.height = canvas.height;
      p.base.getContext('2d').drawImage(canvas, 0, 0);
      canvas.width = canvas.height = 0;
      marks(p);
    }).catch(error => console.error(error));
    marks(p);
  }
  function marks(p, extra) {
    if (!p.near) return;
    const w = pixels(p), h = Math.round(w * p.tall / 1000);
    if (p.over.width !== w || p.over.height !== h) { p.over.width = w; p.over.height = h; }
    const c = p.over.getContext('2d');
    c.clearRect(0, 0, w, h);
    paint(c, w / 1000, items.filter(m => m.page === p.i && m !== writing?.old).concat(extra ?? []));
  }
  const near = new IntersectionObserver(all => { for (const e of all) { const p = pages.find(p => p.box === e.target); p.near = e.isIntersecting; show(p); } }, { root: area, rootMargin: '500px 0px' });
  size();
  pages.forEach(p => near.observe(p.box));
  let later;
  function refresh() { size(); clearTimeout(later); later = setTimeout(() => pages.forEach(show), 160); }
  new ResizeObserver(() => { if (!writing) refresh(); }).observe(area);

  /** Zooms so that the point under the fingers stays where it is. */
  function zoomTo(next, x = area.clientWidth / 2, y = area.clientHeight / 2) {
    next = Math.min(6, Math.max(1, next));
    const p = at(x + area.getBoundingClientRect().left, y + area.getBoundingClientRect().top) ?? pages[0];
    const was = p.box.getBoundingClientRect(), a = area.getBoundingClientRect();
    const fx = (x + a.left - was.left) / was.width, fy = (y + a.top - was.top) / was.height;
    zoom = next;
    refresh();
    writing?.lay();
    const is = p.box.getBoundingClientRect();
    area.scrollLeft += is.left + fx * is.width - (x + a.left);
    area.scrollTop += is.top + fy * is.height - (y + a.top);
  }
  /** The page at a place on the screen, or the closest one above or below. */
  function at(x, y) {
    let best = null, far = Infinity;
    for (const p of pages) { const r = p.box.getBoundingClientRect(), d = Math.max(r.top - y, y - r.bottom, 0); if (d < far) { far = d; best = p; } }
    return best;
  }
  const place = (p, e) => { const r = p.box.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 1000, (e.clientY - r.top) / r.width * 1000]; };

  // ---------- Painting: the same on the screen and in the finished file ----------

  const measure = lab.el('canvas').getContext('2d');
  /** Breaks a text into lines that fit between its place and the edge of the page. */
  function broken(m) {
    measure.font = `500 ${m.size}px Figtree`;
    const room = roomFor(m), lines = [];
    for (const part of m.text.split('\n')) {
      let line = '';
      for (const word of part.split(/(?<= )/)) {
        if (line && measure.measureText((line + word).trimEnd()).width > room) { lines.push(line); line = ''; }
        line += word;
        while (measure.measureText(line.trimEnd()).width > room && line.length > 1) {   // one very long word
          let n = line.length - 1;
          while (n > 1 && measure.measureText(line.slice(0, n)).width > room) n--;
          lines.push(line.slice(0, n)); line = line.slice(n);
        }
      }
      lines.push(line);
    }
    return lines;
  }
  const roomFor = m => Math.max(120, 985 - m.x);

  function paint(c, scale, list) {
    c.save();
    c.scale(scale, scale);
    c.lineCap = c.lineJoin = 'round';
    for (const m of list) {
      c.strokeStyle = c.fillStyle = colour(m.colour);
      c.globalAlpha = m.kind === 'marker' ? .34 : 1;
      if (m.kind === 'text') {
        c.font = `500 ${m.size}px Figtree`; c.textBaseline = 'alphabetic';
        broken(m).forEach((line, i) => c.fillText(line, m.x, m.y + m.size * (LINE * i + 1.0)));
        continue;
      }
      const s = m.points;
      c.lineWidth = m.kind === 'marker' ? MARKER : PEN;
      c.beginPath();
      c.moveTo(s[0], s[1]);
      if (s.length === 2) c.lineTo(s[0] + .1, s[1]);
      for (let i = 2; i < s.length - 2; i += 2) c.quadraticCurveTo(s[i], s[i + 1], (s[i] + s[i + 2]) / 2, (s[i + 1] + s[i + 3]) / 2);
      if (s.length > 2) c.lineTo(s.at(-2), s.at(-1));
      c.stroke();
    }
    c.restore();
  }

  // ---------- Changing ----------

  function set(next, keepPast = true) {
    if (keepPast) { past.push(items); future = []; }
    items = next;
    pages.forEach(p => marks(p));
    changed();
  }
  /** The mark under a point: texts first, then lines. */
  function hit(page, x, y, reach = 12) {
    return items.findLast(m => {
      if (m.page !== page) return false;
      if (m.kind === 'text') { const lines = broken(m); measure.font = `500 ${m.size}px Figtree`; return x > m.x - reach && y > m.y - reach && y < m.y + lines.length * m.size * LINE + reach && x < m.x + Math.max(...lines.map(l => measure.measureText(l).width)) + reach; }
      const s = m.points, r = reach + (m.kind === 'marker' ? MARKER / 2 : 0);
      for (let i = 0; i < s.length; i += 2) {
        const [ax, ay, bx, by] = [s[i], s[i + 1], s[i + 2] ?? s[i], s[i + 3] ?? s[i + 1]], l = (bx - ax) ** 2 + (by - ay) ** 2;
        const k = l ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)) : 0;
        if (Math.hypot(ax + k * (bx - ax) - x, ay + k * (by - ay) - y) < r) return true;
      }
      return false;
    });
  }

  // ---------- Writing text ----------

  function write(p, item, isNew) {
    done();
    const was = { zoom, left: area.scrollLeft, top: area.scrollTop };
    // Phones enlarge the whole page when a small text field opens, so make the paper larger first
    if (item.size * wide() / 1000 < 16.5) { const a = area.getBoundingClientRect(), r = p.box.getBoundingClientRect(); zoomTo(17 / item.size * 1000 / fitting(), r.left + item.x / 1000 * r.width - a.left, r.top + item.y / 1000 * r.width - a.top); }
    const field = lab.el('textarea');
    field.value = item.text;
    field.setAttribute('aria-label', 'Text on the page');
    const lay = () => {
      item = writing?.item ?? item;
      const k = p.box.clientWidth / 1000;
      Object.assign(field.style, { left: item.x * k + 'px', top: item.y * k + 'px', width: roomFor(item) * k + 'px', fontSize: item.size * k + 'px', color: colour(item.colour) });
      field.style.height = 0; field.style.height = Math.max(field.scrollHeight, item.size * k * LINE) + 'px';
    };
    writing = { item, old: item, field, isNew, lay, page: p, was };   // item changes with the colour, old is the mark on the page
    p.box.append(field);
    lay();
    field.addEventListener('input', () => { lay(); changed(); });
    field.addEventListener('blur', done);
    field.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); done(); } });
    field.focus();
    marks(p);
    changed();
  }
  /** Ends writing and keeps the text, if there is any. */
  function done() {
    if (!writing) return;
    const { item, old, field, isNew, was } = writing, text = field.value.trimEnd();
    writing = null;
    field.remove();
    if (isNew ? text : text !== old.text || item !== old) set(items.filter(m => m !== old).concat(text ? { ...item, text } : []));
    else { pages.forEach(p => marks(p)); changed(); }
    // Back to the view from before the paper was made larger
    const larger = zoom !== was.zoom;
    zoom = was.zoom;
    refresh();
    if (larger) { area.scrollLeft = was.left; area.scrollTop = was.top; }
  }
  /** All marks, with the text that is being written right now. */
  function current() {
    if (!writing) return items;
    const text = writing.field.value.trimEnd();
    return items.filter(m => m !== writing.old).concat(text ? { ...writing.item, text } : []);
  }

  // ---------- Fingers, pen and mouse ----------

  const down = new Map();
  let stroke = null, drag = null, erased = null, pinch = null, wrote = false;

  area.addEventListener('pointerdown', e => {
    if (e.target === writing?.field || e.button > 0) return;
    wrote = !!writing;   // a tap next to a text only ends writing
    if (writing) done();
    if (tool === 'move') return;
    down.set(e.pointerId, e);
    if (down.size === 2) {   // two fingers move and zoom, whatever the tool
      stroke = drag = null;
      if (erased) { erased = null; }
      const [a, b] = [...down.values()], r = area.getBoundingClientRect();
      pinch = { far: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), zoom, x: (a.clientX + b.clientX) / 2 - r.left, y: (a.clientY + b.clientY) / 2 - r.top };
      pages.forEach(p => marks(p));
      return;
    }
    const p = pages.find(p => p.box.contains(e.target));
    if (!p || down.size > 1) return;
    const [x, y] = place(p, e);
    if (tool === 'pen' || tool === 'marker') { stroke = { p, item: { page: p.i, kind: tool, colour: pen, points: [Math.round(x * 10) / 10, Math.round(y * 10) / 10] } }; marks(p, [stroke.item]); }
    if (tool === 'eraser') { erased = { any: false }; rub(p, x, y); }
    if (tool === 'text') { const item = hit(p.i, x, y); if (item?.kind === 'text') drag = { p, item, x, y, moved: null }; }
    try { area.setPointerCapture(e.pointerId); } catch {}
  });
  function rub(p, x, y) {
    const m = hit(p.i, x, y);
    if (!m) return;
    set(items.filter(o => o !== m), !erased.any);   // one wipe is one step for Undo
    erased.any = true;
  }
  area.addEventListener('pointermove', e => {
    if (!down.has(e.pointerId)) return;
    down.set(e.pointerId, e);
    if (pinch) {
      if (down.size < 2) return;
      const [a, b] = [...down.values()], r = area.getBoundingClientRect();
      const x = (a.clientX + b.clientX) / 2 - r.left, y = (a.clientY + b.clientY) / 2 - r.top;
      area.scrollLeft -= x - pinch.x; area.scrollTop -= y - pinch.y;
      pinch.x = x; pinch.y = y;
      zoomTo(pinch.zoom * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch.far, x, y);
      return;
    }
    if (stroke) {
      for (const step of e.getCoalescedEvents?.() ?? [e]) {
        const [x, y] = place(stroke.p, step), s = stroke.item.points;
        if (Math.hypot(x - s.at(-2), y - s.at(-1)) > 1.2) s.push(Math.round(x * 10) / 10, Math.round(y * 10) / 10);
      }
      marks(stroke.p, [stroke.item]);
    }
    if (erased) { const p = at(e.clientX, e.clientY); if (p) rub(p, ...place(p, e)); }
    if (drag) {
      const [x, y] = place(drag.p, e);
      if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < 8) return;
      const next = { ...drag.item, x: Math.min(900, Math.max(0, drag.item.x + x - drag.x)), y: Math.min(drag.p.tall - drag.item.size, Math.max(0, drag.item.y + y - drag.y)) };
      set(items.map(m => m === (drag.moved ?? drag.item) ? next : m), !drag.moved);
      drag.moved = next;
    }
  });
  const up = e => {
    if (!down.delete(e.pointerId)) return;
    if (pinch) { if (!down.size) pinch = null; return; }
    if (stroke) { const { item } = stroke; stroke = null; if (e.type === 'pointerup') set([...items, item]); else pages.forEach(p => marks(p)); }
    erased = null;
    if (drag?.moved) wrote = true;   // moving is not a tap
    drag = null;
  };
  area.addEventListener('pointerup', up);
  area.addEventListener('pointercancel', up);
  // A phone opens its keyboard only for a real tap, so text starts here
  area.addEventListener('click', e => {
    if (tool !== 'text' || wrote || writing) return;
    const p = pages.find(p => { const r = p.box.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
    if (!p) return;
    const [x, y] = place(p, e), item = hit(p.i, x, y);
    if (item?.kind === 'text') write(p, item, false);
    else write(p, { page: p.i, kind: 'text', colour: pen, size: TEXT, x: Math.min(860, Math.round(x)), y: Math.max(0, Math.round(y - TEXT * .65)), text: '' }, true);
  });
  // Two fingers also zoom while moving the page
  let apart = null;
  area.addEventListener('touchmove', e => {
    if (tool !== 'move' || e.touches.length !== 2) { apart = null; return; }
    if (e.cancelable) e.preventDefault();
    const [a, b] = e.touches, r = area.getBoundingClientRect(), far = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    apart ??= { far, zoom };
    zoomTo(apart.zoom * far / apart.far, (a.clientX + b.clientX) / 2 - r.left, (a.clientY + b.clientY) / 2 - r.top);
  }, { passive: false });
  area.addEventListener('touchend', () => { apart = null; });
  area.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); const r = area.getBoundingClientRect(); zoomTo(zoom * Math.exp(-e.deltaY / 200), e.clientX - r.left, e.clientY - r.top); }, { passive: false });

  // ---------- Tools ----------

  function choose(next) {
    if (writing && next !== 'text') done();
    tool = next;
    area.classList.toggle('drawing', tool !== 'move');
    press(Object.fromEntries(['move', 'pen', 'marker', 'text', 'eraser'].map(n => [n, n === tool])));
  }
  function tint() { document.querySelector('.dot').style.setProperty('--pen', colour(pen)); }
  const back = (from, to) => { done(); if (from.length) { to.push(items); set(from.pop(), false); } };
  const actions = {
    undo: () => back(past, future), redo: () => back(future, past),
    colour() { pen = (pen + 1) % COLOURS.length; tint(); if (writing) { writing.item = { ...writing.item, colour: pen }; writing.lay(); changed(); } },
    larger: () => zoomTo(zoom * 1.35), smaller: () => zoomTo(zoom / 1.35),
  };
  document.addEventListener('keydown', e => {
    if (writing || !(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z') return;
    e.preventDefault(); e.shiftKey ? actions.redo() : actions.undo();
  });
  choose('pen'); tint();

  return {
    do(what, byKey) {
      if (actions[what]) return actions[what]();
      choose(what);
      if (what !== 'text' || !byKey || writing) return;
      // Without a pointer, the text starts in the middle of what is visible
      const r = area.getBoundingClientRect(), p = at(r.left + r.width / 2, r.top + r.height / 2), [x, y] = place(p, { clientX: r.left + r.width / 3, clientY: r.top + r.height / 2 });
      write(p, { page: p.i, kind: 'text', colour: pen, size: TEXT, x: Math.min(860, Math.max(0, Math.round(x))), y: Math.min(p.tall - TEXT, Math.max(0, Math.round(y))), text: '' }, true);
    },
    dirty: () => current().length > 0,
    keep: () => ({ items: current() }),
    async file() {
      done();
      say('Making the edited file …');
      const marked = i => items.filter(m => m.page === i);
      return new File([await source.save(marked, paint)], editedName(name), { type: 'application/pdf' });
    },
  };
}

// ---------- Photos ----------

async function openPhoto(bytes) {
  const image = new Image();
  image.src = URL.createObjectURL(new Blob([bytes]));
  try { await image.decode(); } catch { throw Object.assign(new Error('photo'), { plain: 'This picture can’t be opened.' }); }
  const { naturalWidth: width, naturalHeight: height } = image;
  return {
    pages: [{ width, height }],
    draw: (_, canvas) => canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height),
    /** The photo with the marks on it, as a PDF as wide as a sheet of paper. */
    async save(marked, paint) {
      const { PDFDocument } = await import('./engine/pdf-lib.js?v=1'), canvas = lab.el('canvas');
      // Small pictures are enlarged, so that the writing on them stays sharp
      const scale = Math.min(3200 / Math.max(width, height), Math.max(1, 1400 / width));
      canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale);
      const c = canvas.getContext('2d');
      c.fillStyle = 'white'; c.fillRect(0, 0, canvas.width, canvas.height);
      c.drawImage(image, 0, 0, canvas.width, canvas.height);
      paint(c, canvas.width / 1000, marked(0));
      const blob = await new Promise(done => canvas.toBlob(done, 'image/jpeg', .88));
      const out = await PDFDocument.create(), [w, h] = [595, 595 * height / width];
      out.addPage([w, h]).drawImage(await out.embedJpg(new Uint8Array(await blob.arrayBuffer())), { x: 0, y: 0, width: w, height: h });
      return await out.save();
    },
  };
}

// ---------- PDF ----------

async function openPdf(bytes) {
  const pdf = await import('./engine/pdf.js?v=1');
  pdf.GlobalWorkerOptions.workerSrc = '/coaching/engine/pdf.worker.js?v=1';
  let file;
  try { file = await pdf.getDocument({ data: bytes.slice(), wasmUrl: '/coaching/engine/wasm/', standardFontDataUrl: '/coaching/engine/fonts/', isEvalSupported: false }).promise; }
  catch (error) { throw error?.name === 'PasswordException' ? Object.assign(error, { plain: 'This PDF is locked with a password, so it can’t be opened here.' }) : error; }
  const sheets = await Promise.all(Array.from({ length: file.numPages }, (_, i) => file.getPage(i + 1)));
  const sizes = sheets.map(s => { const { width, height } = s.getViewport({ scale: 1 }); return { width, height }; });
  const draw = (i, canvas) => sheets[i].render({ canvas, canvasContext: canvas.getContext('2d'), viewport: sheets[i].getViewport({ scale: canvas.width / sizes[i].width }) }).promise;
  /** The marks of one page as a picture; with the page itself underneath if asked. */
  async function picture(i, list, paint, whole) {
    const canvas = lab.el('canvas');
    canvas.width = Math.round(Math.min(2000, Math.max(1400, sizes[i].width * 2.6))); canvas.height = Math.round(canvas.width * sizes[i].height / sizes[i].width);
    if (canvas.width * canvas.height > 14e6) { const k = Math.sqrt(14e6 / canvas.width / canvas.height); canvas.width *= k; canvas.height *= k; }
    if (whole) await draw(i, canvas);
    paint(canvas.getContext('2d'), canvas.width / 1000, list);
    const blob = await new Promise(done => canvas.toBlob(done, whole ? 'image/jpeg' : 'image/png', .88));
    canvas.width = canvas.height = 0;
    return new Uint8Array(await blob.arrayBuffer());
  }
  return {
    pages: sizes, draw,
    async save(marked, paint) {
      const { PDFDocument, degrees } = await import('./engine/pdf-lib.js?v=1');
      let out;
      try {
        out = await PDFDocument.load(bytes, { updateMetadata: false });
        for (let i = 0; i < sizes.length; i++) {
          if (!marked(i).length) continue;
          const page = out.getPage(i), turn = ((page.getRotation().angle % 360) + 360) % 360;
          // What is visible of the page, before it is turned
          const m = page.getMediaBox(), c = page.getCropBox();
          const x = Math.max(m.x, c.x), y = Math.max(m.y, c.y), w = Math.min(m.x + m.width, c.x + c.width) - x, h = Math.min(m.y + m.height, c.y + c.height) - y;
          const image = await out.embedPng(await picture(i, marked(i), paint, false));
          const [px, py] = { 0: [x, y], 90: [x + w, y], 180: [x + w, y + h], 270: [x, y + h] }[turn];
          page.drawImage(image, { x: px, y: py, width: turn % 180 ? h : w, height: turn % 180 ? w : h, rotate: degrees(turn) });
        }
        return await out.save();
      } catch (error) {
        // Some PDFs don't allow additions. Then every page becomes a picture with the marks on it
        console.warn('Making pictures of the pages instead', error);
        out = await PDFDocument.create();
        for (let i = 0; i < sizes.length; i++) {
          const { width, height } = sizes[i];
          out.addPage([width, height]).drawImage(await out.embedJpg(await picture(i, marked(i), paint, true)), { x: 0, y: 0, width, height });
        }
        return await out.save();
      }
    },
  };
}

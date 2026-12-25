// Lays out documents with Typst, away from the page itself so that typing never waits.
// Gets:   {do: 'start', size}   {do: 'picture', name, bytes}   {do: 'layout', text, title, lang}   {do: 'draw', page, scale, version, key}   {do: 'pdf', text, title, lang}
// Sends:  {type: 'progress', part}   'ready'   'layout'   'page'   'pdf'   'broken'
import { startCompiler, TypstCompilerBuilder, startRenderer, TypstRendererBuilder, RenderPageImageOptions } from './engine/typst.js?v=1';

const ENGINE = 1;   // raise when a file in engine/ changes
const FONTS = ['LibertinusSerif-Regular', 'LibertinusSerif-Bold', 'LibertinusSerif-Italic', 'LibertinusSerif-BoldItalic', 'NewCMMath-Regular', 'DejaVuSansMono'];

// How every document looks. It is one line, so that line numbers in messages stay simple to work out.
// The hidden list of headings and where they landed lets the page follow the cursor.
const string = s => JSON.stringify(s).replace(/\\u([0-9a-f]{4})/g, '\\u{$1}');
const look = (title, lang) => `#set document(title: ${string(title)}); #set text(font: "Libertinus Serif", size: 11pt, lang: "${lang}"); `
  + '#set page(paper: "a4", margin: (x: 2.6cm, y: 2.8cm), footer: context if counter(page).final().first() > 1 { align(center, text(9pt, counter(page).display())) }); '
  + '#set par(justify: true, leading: .72em, spacing: 1.25em); #set list(indent: .5em, spacing: .8em); #set enum(indent: .5em, spacing: .8em); '
  + '#show heading: set block(above: 1.9em, below: .95em); #show heading: set par(justify: false); #show heading.where(level: 1): set text(size: 25pt, weight: "regular"); #show heading.where(level: 1): set block(below: 1em); '
  + '#show heading.where(level: 2): set text(size: 14.5pt); #show heading.where(level: 3): set text(size: 11.5pt); '
  + '#set table(inset: (x: 8pt, y: 7pt), stroke: (_, y) => (bottom: if y == 0 { .8pt } else { .4pt + luma(190) })); #show table.cell.where(y: 0): strong; #show table: set par(justify: false); '
  + '#set figure(gap: 1em); #show figure: set block(above: 1.8em, below: 1.8em); #show figure.caption: set text(size: 9.5pt); #show link: underline; '
  + '#context [#metadata(query(heading.where(outlined: true)).map(h => { let p = h.location().position(); (p.page, p.y.pt()) })) <aaronlab-places>]\n';

let compiler, renderer, session, version = 0;
const pictures = new Set();

/** One file of the engine: from this browser's store, or from the server the first time. */
async function file(name, count) {
  const url = `engine/${name}.bin?v=${ENGINE}`;
  const store = await caches.open('aaronlab-write-' + ENGINE).catch(() => null);
  let answer = await store?.match(url).catch(() => null);
  if (!answer) {
    answer = await fetch(url);
    if (!answer.ok) throw new Error(`${name}: ${answer.status}`);
    const parts = [], reader = answer.body.getReader();
    for (let r; !(r = await reader.read()).done;) { parts.push(r.value); count(r.value.length); }
    const blob = new Blob(parts);
    await store?.put(url, new Response(blob)).catch(() => {});   // no room is no problem
    answer = new Response(blob);
  }
  const bytes = new Uint8Array(await answer.arrayBuffer());
  // Compressed, unless the server or browser has already unpacked it
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

async function start(size) {
  for (const old of await caches.keys().catch(() => [])) if (old.startsWith('aaronlab-write-') && old !== 'aaronlab-write-' + ENGINE) caches.delete(old);
  let loaded = 0;
  const count = n => postMessage({ type: 'progress', part: Math.min(1, (loaded += n) / size) });
  const [compile, render, ...fonts] = await Promise.all(['compiler', 'renderer', ...FONTS].map(name => file(name, count)));
  await Promise.all([startCompiler({ module_or_path: compile }), startRenderer({ module_or_path: render })]);
  const builder = new TypstCompilerBuilder();
  builder.set_dummy_access_model();
  for (const font of fonts) await builder.add_raw_font(font);
  compiler = await builder.build();
  renderer = await new TypstRendererBuilder().build();
  postMessage({ type: 'ready' });
}

/** Phones turn straight quotes into curly ones, which Typst does not accept around file names and settings. */
const straight = text => text.replace(/#[a-z][a-z.]*\([^\[\]\n]*/gi, code => code.replace(/[“”„]/g, '"'));

function problem(diagnostics = []) {
  const first = diagnostics.find(d => d.severity === 'error') ?? diagnostics[0];
  const line = first?.path === '/main.typ' && Number(first.range.split(':')[0]);
  return { message: first?.message ?? 'unknown problem', line: line > 0 ? line : null };
}

/** Runs something with the laid out document. format: 0 for drawing, 1 for PDF. */
function lay({ text, title, lang }, format, use) {
  compiler.add_source('/main.typ', look(title, lang) + straight(text));
  const world = compiler.snapshot('/', '/main.typ', undefined);
  try {
    const { result, diagnostics } = world.get_artifact(format, 3);
    return result ? use(result, world) : { problem: problem(diagnostics) };
  } finally { world.free(); }
}

const jobs = {
  start: ({ size }) => start(size),
  picture({ name, bytes }) { pictures.add(name); compiler.map_shadow('/' + name, bytes); },
  forget() { for (const name of pictures) compiler.unmap_shadow('/' + name); pictures.clear(); compiler.reset(); },
  layout(job) {
    const done = lay(job, 0, (result, world) => {
      const next = renderer.session_from_artifact(result, 'vector');
      session?.free();
      session = next;
      const info = session.pages_info, pages = [];
      for (let i = 0; i < info.page_count; i++) { const p = info.page(i); pages.push([p.width_pt, p.height_pt]); }
      let places = [];
      try { places = JSON.parse(world.query(0, '<aaronlab-places>', 'value'))[0] ?? []; } catch {}
      return { pages, places, version: ++version };
    });
    postMessage({ type: 'layout', ...done });
  },
  async draw({ page, scale, version: asked, key }) {
    if (asked !== version) return;
    const [w, h] = [session.pages_info.page(page).width_pt, session.pages_info.page(page).height_pt];
    const canvas = new OffscreenCanvas(Math.round(w * scale), Math.round(h * scale));
    const options = new RenderPageImageOptions();
    options.page_off = page; options.pixel_per_pt = scale; options.background_color = '#00000000'; options.data_selection = 1;
    if (key) options.cache_key = key;
    const drawn = await renderer.render_page_to_canvas(session, canvas.getContext('2d'), options);
    // The same key means that this page looks as before
    const picture = drawn.cacheKey === key ? null : canvas.transferToImageBitmap();
    postMessage({ type: 'page', page, version: asked, scale, key: drawn.cacheKey, picture }, picture ? [picture] : []);
  },
  pdf(job) {
    const done = lay(job, 1, bytes => ({ bytes }));
    postMessage({ type: 'pdf', ...done }, done.bytes ? [done.bytes.buffer] : []);
  },
};

// One job after the other, in the order they came
let queue = Promise.resolve();
onmessage = ({ data }) => {
  queue = queue.then(() => jobs[data.do](data)).catch(error => {
    console.error(error);
    postMessage({ type: 'broken', during: data.do, message: String(error?.message ?? error) });
  });
};

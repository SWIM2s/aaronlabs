// How Typst text looks while writing: titles large, bold bold, and the signs themselves in grey.
import { StreamLanguage, HighlightStyle, syntaxHighlighting, Tag } from './engine/codemirror.js?v=1';

const names = ['title', 'section', 'part', 'strong', 'em', 'math', 'code', 'raw', 'comment', 'sign'];
const tags = Object.fromEntries(names.map(n => [n, Tag.define()]));

/** Reads one piece of text and says what it is. state remembers what is open. */
function token(stream, state) {
  if (stream.sol()) {
    state.heading = '';
    if (!stream.string.trim()) { state.strong = state.em = false; }   // both end with their paragraph at the latest
  }
  const styles = kind => [state.heading, state.strong && 'strong', state.em && 'em', kind].filter(Boolean).join(' ') || null;

  if (state.comment) { if (stream.skipTo('*/')) { stream.match('*/'); state.comment = false; } else stream.skipToEnd(); return 'comment'; }
  if (state.raw) { if (stream.skipTo(state.raw)) { stream.match(state.raw); state.raw = ''; } else stream.skipToEnd(); return 'raw'; }
  if (state.math) {
    if (stream.match(/^\\./)) return 'math';
    if (stream.eat('$')) { state.math = false; return 'sign'; }
    stream.next(); stream.eatWhile(/[^$\\]/);
    return 'math';
  }
  // Inside the brackets of a command: until they close, with [text] inside read as text again
  const open = state.open.at(-1);
  if (open === '(' || open === '{') {
    if (stream.match(/^"(?:[^"\\]|\\.)*"?/)) return 'code';
    if (stream.match('//')) { stream.skipToEnd(); return 'comment'; }
    const c = stream.next();
    if ('([{'.includes(c)) state.open.push(c); else if (')]}'.includes(c)) { state.open.pop(); after(stream, state); } else stream.eatWhile(/[^()[\]{}"/]/);
    return 'code';
  }

  if (stream.sol()) {
    const heading = stream.match(/^\s*(=+)(?=\s)/);
    if (heading) { state.heading = ['title', 'section', 'part'][Math.min(heading[1].length, 3) - 1]; return styles('sign'); }
    if (stream.match(/^\s*(?:[-+]|\d+\.)(?=\s)/)) return 'sign';
  }
  if (stream.match(/^\\./)) return styles();
  if (stream.match(/^https?:\/\/[^\s\])]+/)) return styles();
  if (stream.match('//')) { stream.skipToEnd(); return 'comment'; }
  if (stream.match('/*')) { state.comment = true; return 'comment'; }
  const ticks = stream.match(/^`+/);
  if (ticks) { if (ticks[0].length !== 2) state.raw = ticks[0]; return 'raw'; }
  if (stream.eat('$')) { state.math = true; return 'sign'; }
  if (stream.match(/^#(?:let|set|show|import|include)\b/)) { stream.skipToEnd(); return 'code'; }
  if (stream.match(/^#[\p{L}_][\p{L}\d_.-]*/u)) { after(stream, state); return 'code'; }
  if (stream.match(/^#[({]/)) { state.open.push(stream.string[stream.pos - 1]); return 'code'; }
  if (stream.match(/^[@<][\p{L}\d_:.-]+>?/u)) return 'code';
  if (open === '[' && stream.eat(']')) { state.open.pop(); after(stream, state); return 'code'; }
  if (stream.eat('*')) { const was = state.strong; state.strong = true; const s = styles('sign'); state.strong = !was; return s; }
  if (stream.peek() === '_' && (state.em || !/[\p{L}\d]/u.test(stream.string[stream.pos - 1] ?? ' '))) { stream.next(); state.em = !state.em; return styles('sign'); }
  stream.next();
  stream.eatWhile(/[^\\/`$#@<\]*_h]/);
  return styles();
}

/** A command may go on with brackets: #figure(…)[…] */
function after(stream, state) { if (/[([]/.test(stream.peek() ?? '')) state.open.push(stream.next()); }

const typst = StreamLanguage.define({
  name: 'typst',
  startState: () => ({ heading: '', strong: false, em: false, math: false, raw: '', comment: false, open: [] }),
  copyState: s => ({ ...s, open: [...s.open] }),
  token,
  tokenTable: tags,
  languageData: { commentTokens: { line: '//' } },
});

export const typstLook = [typst, syntaxHighlighting(HighlightStyle.define(names.map(n => ({ tag: tags[n], class: 't-' + n }))))];

// Draws the chess dashboard from data.json, which tools/update-chess.py writes.
// Every headline and finding is worked out from the numbers, so they stay true after each update.
{
const $ = id => document.getElementById(id);
const sum = (list, f) => list.reduce((total, item) => total + f(item), 0);
const mean = (list, f) => list.length ? sum(list, f) / list.length : 0;
const num = lab.num; // 1.234,5
const pct = v => Math.round(v * 100) + '%';
const times = (n, one, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`;
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
const DAY = 864e5;
const date = (ms, options) => new Intl.DateTimeFormat('en-GB', {timeZone: 'Europe/Berlin', ...options}).format(ms);
const month = ms => date(ms, {month: 'long', year: 'numeric'});

const NAMES = ['rapid', 'blitz', 'bullet', 'daily'];
const MATE = 0, RESIGNED = 1, TIME = 2, LEFT = 3;
const PHASES = ['Opening', 'Middlegame', 'Endgame'], PHASE_NOTES = ['first 10 moves', '', '6 pieces or fewer, plus pawns'];
const AHEAD = 80, PLAYABLE = 40; // winning chance in percent

/* data.json holds each game as a list, see update-chess.py */
function unpack(row, openings) {
  const [day, cls, white, score, how, before, after, opp, opening, plies, clock, base, run, prev, e] = row; // prev: result of the game right before
  const parts = i => [0, 1, 2].map(p => ({n: e[i + p * 3], acc: e[i + p * 3 + 1], bad: e[i + p * 3 + 2]}));
  const pairs = i => [0, 1, 2, 3].map(b => ({n: e[i + b * 2], bad: e[i + b * 2 + 1]}));
  return {t: Date.parse(day + 'T12:00Z'), cls, white: !!white, score, how, before, after, opp, opening: openings[opening].replace("'", '’'), moves: Math.ceil(plies / 2), clock, base, run, prev,
    expected: 1 / (1 + 10 ** ((opp - before) / 400)),
    e: e && {me: parts(0), them: parts(9), end: e[18], max: e[19], ten: e[20], gifts: e[21], taken: e[22], kinds: e.slice(23, 27), speed: pairs(27), left: pairs(35)}};
}

const add = (games, pick) => { const total = {n: 0, bad: 0, acc: 0}; games.forEach(g => { const p = pick(g); total.n += p.n; total.bad += p.bad; total.acc += p.acc ?? 0; }); return total; };
const rate = p => p.n ? p.bad / p.n * 100 : 0;
const whole = parts => ({n: sum(parts, p => p.n), bad: sum(parts, p => p.bad), acc: sum(parts, p => p.acc)});

function start(data) {
const all = data.games.map(row => unpack(row, data.openings));
const updated = Date.parse(data.updated);

/* ---------- Building blocks ---------- */
function bars(id, rows, {max, format, highlight}) {
  const top = max ?? Math.max(...rows.map(r => Math.max(...[r.value].flat())), .001);
  $(id).replaceChildren(...rows.flatMap(r => {
    const name = el('span', r.name), track = el('span', undefined, 'track'), value = el('b');
    if (r.note) name.append(el('small', r.note));
    [r.value].flat().forEach((v, i, list) => {
      const bar = el('i', undefined, list.length > 1 ? (i ? '' : 'me') : highlight && r !== highlight ? '' : 'me');
      bar.style.width = Math.min(100, v / top * 100) + '%'; track.append(bar);
    });
    track.setAttribute('aria-hidden', 'true');
    value.append(...[r.value].flat().map((v, i) => { const s = i ? el('small', format(v)) : el('span', format(v)); if (r.value.length > 1) s.setAttribute('aria-label', (i ? 'my opponents ' : 'me ') + format(v)); return s; }));
    return innerWidth <= 480 ? [name, value, track] : [name, track, value];
  }));
}
function facts(id, list) {
  $(id).replaceChildren(...list.filter(Boolean).map(([name, value, ...notes]) => { const d = el('div'); d.append(el('dt', name), el('dd', value, 'fig'), ...notes.filter(Boolean).map(n => el('dd', n))); return d; }));
}
function table(id, head, rows) {
  const line = (cells, tag) => { const tr = el('tr'); tr.append(...cells.map((c, i) => { const td = el(tag === 'th' || !i ? 'th' : 'td', c?.text ?? c, c?.cls); td.scope = tag === 'th' ? 'col' : 'row'; return td; })); return tr; };
  const thead = el('thead'), tbody = el('tbody'); thead.append(line(head, 'th')); tbody.append(...rows.map(r => line(r, 'td'))); $(id).replaceChildren(thead, tbody);
}

/* ---------- Findings: what each habit costs, in games ---------- */
function findings(games) {
  const checked = games.filter(g => g.e), out = [];
  if (checked.length < 20) return out;
  const lost = checked.filter(g => g.score === 0), chance = list => sum(list, g => g.e.end / 100);
  const push = (cost, title, text, todo) => out.push({cost, title, text, todo});

  // Each game that got away counts once: first left games, then lost on time, resigned, and at last a lead that slipped
  const left = lost.filter(g => g.how === LEFT), open = left.filter(g => g.e.end >= PLAYABLE);
  if (left.length) push(chance(left), 'Stay until the game is over',
    `${times(left.length, 'loss', 'losses')} came from leaving the game or losing the connection, which is ${pct(left.length / lost.length)} of all my losses. In ${open.length} of them the position was still about even or better for me.`,
    'Start a game only when I have time to finish it, and play on until mate or resignation.');
  const flagged = lost.filter(g => g.how === TIME), fine = flagged.filter(g => g.e.end >= PLAYABLE);
  if (flagged.length) push(chance(flagged), 'Keep some time for the end',
    `My clock ran out in ${times(flagged.length, 'game')}. In ${fine.length} of them I was not losing on the board.`,
    'With a tenth of my time left, play safe, simple moves at once.');
  const gaveup = lost.filter(g => g.how === RESIGNED), early = gaveup.filter(g => g.e.end >= 20);
  if (gaveup.length) push(chance(gaveup), 'Resign later',
    `I resigned ${times(gaveup.length, 'game')}. In ${early.length} of them I still had at least a 20% chance.`,
    'Play five more moves before resigning. Opponents at my level blunder too.');
  const ahead = checked.filter(g => g.e.max >= AHEAD), slipped = ahead.filter(g => g.score < 1 && !(g.score === 0 && [LEFT, TIME].includes(g.how) && g.e.end >= PLAYABLE));
  if (ahead.length) push(sum(slipped, g => AHEAD / 100 - g.score), 'Win the games I am winning',
    `I was clearly ahead in ${times(ahead.length, 'game')} and let ${slipped.length} of them slip on the board.`,
    'When ahead, trade pieces, and before each move check what the opponent can capture.');

  // Blunders I make beyond what my opponents make, at a quarter of a game each
  PHASES.forEach((name, p) => { const me = add(checked, g => g.e.me[p]), them = add(checked, g => g.e.them[p]), extra = me.bad - me.n * rate(them) / 100;
    if (me.n > 200 && extra > 0) push(extra * .25, `Practise the ${name.toLowerCase()}`, `I blunder ${num(rate(me), 1)} times per 100 moves there. My opponents blunder ${num(rate(them), 1)} times.`, ['Learn the plans of my two main openings, not long lines of moves.', 'Look at every check and capture, mine and theirs, before I move.', 'Practise simple king and pawn, and rook endings.'][p]); });

  // Openings and moods: score below what the ratings predict, cut down when there are few games
  const below = list => sum(list, g => g.expected - g.score) * list.length / (list.length + 20);
  const worst = groups(games).filter(o => o.list.length >= 12 && o.name !== 'Unknown').map(o => ({...o, cost: below(o.list)})).sort((a, b) => b.cost - a.cost)[0];
  if (worst?.cost > 0) push(worst.cost, `Fix the ${worst.name} as ${worst.white ? 'White' : 'Black'}`,
    `I score ${pct(mean(worst.list, g => g.score))} in ${times(worst.list.length, 'game')}. The ratings suggest ${pct(mean(worst.list, g => g.expected))}.`,
    'Replay my last three losses in it and find the first move that went wrong.');
  const tilt = games.filter(g => g.prev === 0);
  if (tilt.length >= 20 && below(tilt) > 0) push(below(tilt), 'Take a break after a loss',
    `Right after a loss I score ${pct(mean(tilt, g => g.score))} in ${times(tilt.length, 'game')}. The ratings suggest ${pct(mean(tilt, g => g.expected))}.`,
    'After a loss, stop for ten minutes before the next game.');
  return out.sort((a, b) => b.cost - a.cost);
}
function groups(games) {
  const map = new Map();
  games.forEach(g => { const key = g.white + g.opening; if (!map.has(key)) map.set(key, {name: g.opening, white: g.white, list: []}); map.get(key).list.push(g); });
  return [...map.values()].sort((a, b) => b.list.length - a.list.length);
}

/* ---------- The page for the chosen filters ---------- */
let days = [];
function render() {
  const form = new FormData($('filters')), cls = +form.get('cls'), months = +form.get('period');
  const mine = all.filter(g => g.cls === cls), span = months * 30.44 * DAY, from = months ? updated + DAY - span : 0;
  const games = mine.filter(g => g.t >= from), past = months ? mine.filter(g => g.t >= from - span && g.t < from) : [];
  const checked = games.filter(g => g.e), type = NAMES[cls], best = data.ratings[type];
  if (!games.length) { $('title').textContent = `No ${type} games in this period`; $('lead').textContent = 'Choose a longer period.'; return; }

  const now = mine.at(-1).after, change = now - games[0].before, when = {3: 'in the last 3 months', 12: 'in the last 12 months', 0: `since ${month(games[0].t)}`}[months];
  $('title').textContent = `My ${type} rating is ${num(now)}`;
  $('lead').textContent = (Math.abs(change) < 5 ? `About the same as at the start, ` : `${change > 0 ? 'Up' : 'Down'} ${num(Math.abs(change))} points `) + `${when}, over ${times(games.length, 'game')}. My best is ${num(best.best)}, from ${month(Date.parse(best.bestDay))}.`;
  $('rating').setAttribute('aria-label', `My ${type} rating went from ${num(games[0].before)} to ${num(now)} ${when}. Use the arrow keys to read single days.`);

  days = []; games.forEach(g => { const d = date(g.t, {day: 'numeric', month: 'short', year: 'numeric'}); if (days.at(-1)?.d === d) { days.at(-1).r = g.after; days.at(-1).n++; } else days.push({d, t: g.t, r: g.after, n: 1}); days.at(-1).top = Math.max(days.at(-1).top ?? 0, g.after); });
  // One point per day is its last rating, except on the best day, so that the chart shows the true peak
  const peak = days.reduce((a, b) => b.top > a.top ? b : a); if (peak !== days.at(-1)) peak.r = peak.top;
  drawRating();

  // Key figures
  const score = mean(games, g => g.score), was = past.length >= 20 && mean(past, g => g.score);
  const me = add(checked, g => whole(g.e.me)), them = add(checked, g => whole(g.e.them));
  const pastChecked = past.filter(g => g.e), before = pastChecked.length >= 20 && add(pastChecked, g => whole(g.e.me)), versus = v => v === false ? '' : `${v} in the period before`;
  const ahead = checked.filter(g => g.e.max >= AHEAD), gifts = sum(checked, g => g.e.gifts);
  const count = s => games.filter(g => g.score === s).length;
  facts('facts', [
    ['Score', pct(score), `${times(count(1), 'win')}, ${times(count(.5), 'draw')}, ${times(count(0), 'loss', 'losses')}`, versus(was === false ? false : pct(was))],
    checked.length && ['Accuracy', pct(me.acc / me.n / 100), `My opponents: ${pct(them.acc / them.n / 100)}`, versus(before ? pct(before.acc / before.n / 100) : false)],
    checked.length && ['Blunders per game', num(me.bad / checked.length, 1), `My opponents: ${num(them.bad / checked.length, 1)}`, versus(before ? num(before.bad / pastChecked.length, 1) : false)],
    ahead.length && ['Winning positions won', pct(mean(ahead, g => +(g.score === 1))), `Of ${times(ahead.length, 'game')} where I was clearly ahead`]]);

  // What to work on
  const list = findings(games).filter(f => f.cost >= 1).slice(0, 3);
  $('focusnote').textContent = list.length ? `A win is worth one point. Each number estimates the points that got away in ${times(checked.length, 'checked game')}: what my position was worth, minus what I got. They can overlap a little.` : 'There are too few checked games in this period to say. Choose a longer period.';
  $('focus').replaceChildren(...list.map(f => { const li = el('li', undefined, 'item'), cost = el('div', num(f.cost), 'cost'), text = el('div'); cost.className = 'fig cost'; cost.append(el('small', Math.round(f.cost) === 1 ? 'point lost' : 'points lost')); text.append(el('h3', f.title), el('p', f.text, 'quiet'), el('p', f.todo, 'do')); li.append(cost, text); return li; }));

  // Mistakes
  const phases = PHASES.map((name, p) => ({name, note: PHASE_NOTES[p], value: [rate(add(checked, g => g.e.me[p])), rate(add(checked, g => g.e.them[p]))]}));
  const worst = phases.reduce((a, b) => b.value[0] > a.value[0] ? b : a);
  bars('phase', phases, {format: v => num(v, 1)});
  $('phaseh').textContent = `I blunder most in the ${worst.name.toLowerCase()}`;
  const gap = phases.map(p => ({p, d: p.value[0] - p.value[1]})).sort((a, b) => b.d - a.d)[0];
  $('phasep').textContent = gap.d > .3 ? `Compared with my opponents, I lose the most ground in the ${gap.p.name.toLowerCase()}.` : 'In no phase do I blunder clearly more often than my opponents.';
  if (gifts) $('phasep').textContent += ` My opponents made ${times(gifts, 'blunder')}, and I punished ${pct(sum(checked, g => g.e.taken) / gifts)} of them.`;
  const total = sum(checked, g => sum(g.e.kinds, k => k));
  const kinds = [['Missed a chance', 'my opponent had just blundered'], ['Lost material', 'the best reply was a capture'], ['Allowed a forced mate', ''], ['Something else', 'a weaker position or plan']]
    .map(([name, note], i) => ({name, note, value: sum(checked, g => g.e.kinds[i]) / (total || 1)}));
  bars('kinds', kinds, {format: pct, highlight: kinds.slice(0, 3).reduce((a, b) => b.value > a.value ? b : a)});

  // Clock
  const speed = ['Under 3 seconds', '3 to 10 seconds', '10 to 30 seconds', 'Over 30 seconds'].map((name, b) => { const p = add(checked, g => g.e.speed[b]); return {name, note: times(p.n, 'move'), value: rate(p), n: p.n}; });
  const left = ['More than half', 'A quarter to a half', 'A tenth to a quarter', 'Less than a tenth'].map((name, b) => { const p = add(checked, g => g.e.left[3 - b]); return {name, note: times(p.n, 'move'), value: rate(p), n: p.n}; });
  bars('speed', speed, {format: v => num(v, 1)}); bars('left', left, {format: v => num(v, 1)});
  const loser = games.filter(g => g.score === 0 && g.how !== TIME && g.clock !== null && g.base), spare = mean(loser, g => g.clock / g.base);
  $('clockh').textContent = spare > .45 ? 'I lose with time to spare' : 'How I use my time';
  $('clockp').textContent = `When I lose, I still have ${pct(spare)} of my time left on average, not counting games lost on time. I tend to think longest in hard positions, so more blunders there don’t mean that thinking hurts. The bars leave out the first eight moves.`;

  // Endings
  const how = (s, names) => { const l = games.filter(g => g.score === s); return names.map((name, i) => ({name, value: l.filter(g => g.how === i).length})).sort((a, b) => b.value - a.value); };
  const losses = how(0, ['Checkmated', 'Resigned', 'Ran out of time', 'Left the game']), wins = how(1, ['Checkmate', 'Opponent resigned', 'Opponent ran out of time', 'Opponent left']);
  const top = Math.max(losses[0].value, wins[0].value, 1), games_ = v => num(v);
  const gone = games.filter(g => g.score === 0 && g.how === LEFT).length, theirs = games.filter(g => g.score === 1 && g.how === LEFT).length, lost = Math.max(1, count(0));
  bars('losses', losses, {max: top, format: games_, highlight: gone / lost > .2 && losses.find(l => l.name === 'Left the game')}); bars('wins', wins, {max: top, format: games_});
  $('endh').textContent = gone / lost > .2 ? `I left ${pct(gone / lost)} of my lost games early` : 'How my games end';
  $('endp').textContent = `Leaving means closing the game or losing the connection and not coming back in time. My opponents did it in ${times(theirs, 'game')}, I did it in ${num(gone)}.`;

  // Openings
  const min = Math.max(3, Math.min(20, Math.round(games.length / 60))), open = groups(games).filter(o => o.name !== 'Unknown' && o.list.length >= min);
  const known = checked.length >= games.length * .8;
  const rows = white => open.filter(o => o.white === white).slice(0, 7).map(o => { const s = mean(o.list, g => g.score), x = mean(o.list, g => g.expected), c = o.list.filter(g => g.e);
    return [o.name, num(o.list.length), {text: pct(s), cls: x - s > .75 / Math.sqrt(o.list.length) ? 'low' : ''}, ...(known ? [c.length ? Math.round(mean(c, g => g.e.ten)) + '%' : ''] : [])]; });
  const head = ['Opening', 'Games', 'Score', ...(known ? ['Chance after move 10'] : [])];
  table('white', head, rows(true)); table('black', head, rows(false));
  const w = mean(games.filter(g => g.white), g => g.score), b = mean(games.filter(g => !g.white), g => g.score);
  $('openh').textContent = Math.abs(w - b) < .04 ? 'White and Black serve me equally well' : `I score better with ${w > b ? 'White' : 'Black'}`;
  $('openp').textContent = `${pct(w)} with White and ${pct(b)} with Black. A coloured score is clearly below what the ratings predict. Openings with fewer than ${min} games are left out.`;

  // When and against whom
  const half = (id, rows) => { const l = rows.filter(r => r.list.length >= 5).map(r => ({name: r.name, note: times(r.list.length, 'game'), value: mean(r.list, g => g.score), n: r.list.length})); bars(id, l, {max: 1, format: pct}); };
  const slots = ['Morning, 5 to 12', 'Afternoon, 12 to 18', 'Evening, 18 to 22', 'Night, 22 to 5'].map((name, i) => { const [n, points] = data.hours[cls + '/' + months][i]; return {name, note: times(n, 'game'), value: points / n, n}; }).filter(s => s.n >= 5);
  bars('hours', slots, {max: 1, format: pct});
  half('before', [['First game', games.filter(g => g.run === 1)], ['After a win', games.filter(g => g.prev === 1)], ['After a loss', games.filter(g => g.prev === 0)], ['Fifth game in a row or later', games.filter(g => g.run >= 5)]].map(([name, list]) => ({name, list})));
  half('level', [['Stronger by 25 or more', games.filter(g => g.opp - g.before >= 25)], ['About equal', games.filter(g => Math.abs(g.opp - g.before) < 25)], ['Weaker by 25 or more', games.filter(g => g.before - g.opp >= 25)]].map(([name, list]) => ({name, list})));
  const solid = slots.filter(s => s.n >= 25).sort((a, b) => b.value - a.value), hi = solid[0], lo = solid.at(-1);
  const spread = solid.length > 1 && hi.value - lo.value > 2.5 * Math.sqrt(.24 / hi.n + .24 / lo.n), name = s => s.name.split(',')[0].toLowerCase();
  const in_ = s => (name(s) === 'night' ? 'at ' : 'in the ') + name(s);
  $('whenh').textContent = spread ? `I play best ${in_(hi)}` : 'The time of day hardly matters';
  $('whenp').textContent = (spread ? `I score ${pct(hi.value)} ${in_(hi)} and ${pct(lo.value)} ${in_(lo)}. ` : 'The differences between times of day are small enough to be chance. ') + 'The thin line marks 50%. Differences based on few games mean little.';

  // Last games
  $('sum').textContent = `See my last ${Math.min(50, games.length)} ${type} games`;
  table('games', ['Date', 'Colour', 'Result', 'Rating', 'Opening', 'Moves', 'Accuracy'], games.slice(-50).reverse().map(g => { const m = g.e && whole(g.e.me);
    return [date(g.t, {day: 'numeric', month: 'short', year: 'numeric'}), g.white ? 'White' : 'Black', (g.score === 1 ? 'Won' : g.score ? 'Draw' : 'Lost') + (g.score === .5 ? '' : [', checkmate', ', resignation', ', on time', ', left the game'][g.how]), num(g.after), g.opening, num(g.moves), m?.n ? pct(m.acc / m.n / 100) : '']; }));
}

/* ---------- Rating chart ---------- */
let place;
function drawRating() {
  const svg = $('rating'), W = svg.clientWidth, H = svg.clientHeight; if (!W || !days.length) return;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); $('tip').hidden = true;
  const rs = days.map(d => d.r), lo = Math.min(...rs), hi = Math.max(...rs), pad = Math.max(10, (hi - lo) * .12), v0 = Math.max(0, lo - pad), v1 = hi + pad;
  const step = [10, 20, 50, 100, 200, 250, 500].find(s => Math.floor(v1 / s) - Math.ceil(v0 / s) < 4) ?? 1000; // at most four lines
  const X = 42, R = W - 46, T = 24, B = H - 32, t0 = days[0].t, t1 = Math.max(days.at(-1).t, t0 + DAY);
  const x = t => X + (t - t0) / (t1 - t0) * (R - X), y = v => B - (v - v0) / (v1 - v0) * (B - T); let out = '';
  for (let v = Math.ceil(v0 / step) * step; v <= v1; v += step) out += `<line class="grid" x1="${X}" x2="${R}" y1="${y(v)}" y2="${y(v)}"/><text x="${X - 10}" y="${y(v) + 5}" text-anchor="end">${num(v)}</text>`;
  const n = W < 340 ? 2 : W < 560 ? 3 : 6, long = t1 - t0 > 300 * DAY;
  for (let i = 0; i < n; i++) { const t = t0 + (t1 - t0) * i / (n - 1); out += `<text x="${x(t)}" y="${H - 6}" text-anchor="${i ? i === n - 1 ? 'end' : 'middle' : 'start'}">${date(t, long ? {month: 'short', year: 'numeric'} : {day: 'numeric', month: 'short'})}</text>`; }
  out += `<path class="line" d="${days.map((d, i) => `${i ? 'L' : 'M'}${x(d.t).toFixed(1)} ${y(d.r).toFixed(1)}`).join('')}"/>`;
  const last = days.at(-1), peak = days.reduce((a, b) => b.r > a.r ? b : a);
  const px = x(peak.t), near = x(last.t) - px <= 60; // close to the end, the label goes to the left
  if (peak !== last) out += `<circle class="peak" cx="${x(peak.t)}" cy="${y(peak.r)}" r="5"/><text class="strong" x="${near ? px - 12 : px}" y="${y(peak.r) + (near ? 5 : -12)}" text-anchor="${near ? 'end' : px < X + 30 ? 'start' : 'middle'}">${num(peak.r)}</text>`;
  out += `<circle class="dot" cx="${x(last.t)}" cy="${y(last.r)}" r="6"/><text class="strong" x="${x(last.t) + 12}" y="${y(last.r) + 5}">${num(last.r)}</text><g id="cross"></g>`;
  svg.innerHTML = out; place = {x, y, T, B, W}; at_ = days.length - 1;
}
let at_ = 0;
function point(i) {
  const d = days[at_ = Math.max(0, Math.min(days.length - 1, i))], {x, y, T, B, W} = place, tip = $('tip');
  $('cross').innerHTML = `<line class="cross" x1="${x(d.t)}" x2="${x(d.t)}" y1="${T}" y2="${B}"/><circle class="dot" cx="${x(d.t)}" cy="${y(d.r)}" r="6"/>`;
  tip.replaceChildren(el('b', num(d.r)), `${d.d}, ${times(d.n, 'game')}`); tip.hidden = false;
  tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, x(d.t) - tip.offsetWidth / 2)) + 'px'; tip.style.top = (y(d.r) - tip.offsetHeight - 14 < -10 ? y(d.r) + 16 : y(d.r) - tip.offsetHeight - 14) + 'px';
}
const calm = () => { $('tip').hidden = true; $('cross')?.replaceChildren(); };
const near = e => { const px = e.clientX - $('rating').getBoundingClientRect().left; let b = 0; days.forEach((d, i) => { if (Math.abs(place.x(d.t) - px) < Math.abs(place.x(days[b].t) - px)) b = i; }); point(b); };
$('rating').addEventListener('pointermove', near); $('rating').addEventListener('pointerdown', near);
$('rating').addEventListener('pointerleave', calm); $('rating').addEventListener('blur', calm);
$('rating').addEventListener('keydown', e => { const d = {ArrowLeft: -1, ArrowRight: 1}[e.key]; if (d) { e.preventDefault(); point(at_ + ($('tip').hidden ? 0 : d)); } });

/* ---------- Training board ---------- */
const FULL = {P: 'pawn', N: 'knight', B: 'bishop', R: 'rook', Q: 'queen', K: 'king'};
const puzzles = data.puzzles.filter(p => p.moves).reverse(); let current = 0, picked = null, solved = false, focus = 0, misses = 0, hinted = false, back = null;
function pieces(fen) { const map = {}; fen.split(' ')[0].split('/').forEach((row, r) => { let f = 0; for (const c of row) if (+c) f += +c; else map['abcdefgh'[f++] + (8 - r)] = c; }); return map; }
function board(state, marks = {}) {
  const p = puzzles[current], black = p.fen.split(' ')[1] === 'b', files = black ? 'hgfedcba' : 'abcdefgh';
  $('board').replaceChildren(...Array.from({length: 64}, (_, i) => {
    const row = i >> 3, f = files[i % 8], r = black ? row + 1 : 8 - row, sq = f + r, c = state[sq], b = el('button');
    b.type = 'button'; b.dataset.sq = sq; b.tabIndex = i === focus ? 0 : -1;
    if (('abcdefgh'.indexOf(f) + r) % 2) b.className = 'dark';
    if (marks[sq]) b.classList.add(marks[sq]);
    const sign = {bad: '\u2715', good: '\u2713'}[marks[sq]]; if (sign) b.append(el('em', sign, 'sign'));
    b.setAttribute('aria-label', sq + (c ? `, ${c < 'a' ? 'white' : 'black'} ${FULL[c.toUpperCase()]}` : ', empty'));
    if (c) b.insertAdjacentHTML('afterbegin', `<svg aria-hidden="true"><use href="pieces.svg#${c < 'a' ? 'w' : 'b'}${c.toUpperCase()}"/></svg>`);
    if (row === 7) b.append(el('em', f, 'file')); if (i % 8 === 0) b.append(el('em', String(r), 'rank'));
    return b;
  }));
}
function moved(state, uci) { // enough for one move, including castling, en passant and promotion
  const s = {...state}, a = uci.slice(0, 2), b = uci.slice(2, 4), c = s[a];
  if (/p/i.test(c) && a[0] !== b[0] && !s[b]) delete s[b[0] + a[1]];
  if (/k/i.test(c) && a[0] === 'e' && 'cg'.includes(b[0]) && Math.abs(a.charCodeAt(0) - b.charCodeAt(0)) === 2) { const [h, to] = b[0] === 'g' ? ['h', 'f'] : ['a', 'd']; s[to + a[1]] = s[h + a[1]]; delete s[h + a[1]]; }
  delete s[a]; s[b] = uci[4] ? (c < 'a' ? uci[4].toUpperCase() : uci[4]) : c; return s;
}
const still = matchMedia('(prefers-reduced-motion: reduce)');
const square = sq => $('board').querySelector(`[data-sq=${sq}]`);
function say(kind, title, text) { $('say').className = 'say ' + kind; $('say').replaceChildren(el('b', title), el('span', text)); }
function buttons() { // one button is always the main one: help after two misses, next once it is solved
  $('help').hidden = solved; $('help').textContent = hinted ? 'Show the answer' : 'Give me a hint'; $('help').classList.toggle('soft', misses < 2);
  $('next').textContent = solved ? 'Next position' : 'Skip'; $('next').classList.toggle('soft', !solved);
}
function redraw(state, marks) { const had = $('board').contains(document.activeElement); board(state, marks); if (had) $('board').children[focus].focus({preventScroll: true}); }
function load(i) {
  clearTimeout(back); current = (i + puzzles.length) % puzzles.length; picked = null; solved = hinted = false; focus = misses = 0;
  const p = puzzles[current], side = p.fen.split(' ')[1] === 'w' ? 'White' : 'Black'; board(pieces(p.fen)); buttons();
  $('turn').textContent = `Position ${current + 1} of ${puzzles.length}`;
  $('story').textContent = `${date(Date.parse(p.day), {day: 'numeric', month: 'long', year: 'numeric'})}, move ${p.move}. My chance to win was ${p.before}%. I played ${p.played[1]}, and it fell to ${p.after}%.`;
  say('', `Your move with ${side}`, 'What should I have played?');
}
function reveal(p, move, right) {
  clearTimeout(back); solved = true; picked = null; redraw(moved(pieces(p.fen), move[0]), {[move[0].slice(0, 2)]: 'was', [move[0].slice(2, 4)]: 'good'}); buttons();
  const other = p.good.filter(g => g !== move).map(g => g[1]);
  say(right ? 'good' : '', right ? `Right, ${move[1]}!` : `The best move was ${move[1]}`, `It keeps my chance at ${p.moves[move[0]]}%.${other.length ? ` ${other.join(' and ')} works too.` : ''}${p.reply ? ` After ${p.played[1]}, ${p.reply} was the strongest reply.` : ''}`);
}
function miss(p, uci) { // shows the move, then takes it back
  const from = uci.slice(0, 2), to = uci.slice(2, 4), state = pieces(p.fen), left = p.moves[uci], fine = p.before - left < 15, own = uci === p.played[0];
  const name = `${FULL[state[from].toUpperCase()]} to ${to}`;
  picked = null; redraw(moved(state, uci), {[from]: 'was', [to]: fine ? 'fine' : 'bad'});
  if (fine) say('', 'Good, but there is a better move', `The ${name} keeps ${left}%. The best move keeps ${p.before}%. Try again.`);
  else { misses++; say('bad', 'Wrong move, try again', own ? `That is what I played in the game. My chance falls from ${p.before}% to ${left}%.` : `After the ${name}, my chance falls from ${p.before}% to ${left}%.`);
    if (!still.matches) $('board').animate([0, -10, 9, -7, 5, -2, 0].map(x => ({transform: `translateX(${x}px)`})), {duration: 420}); }
  buttons();
  const reset = () => redraw(state, hinted ? {[p.good[0][0].slice(0, 2)]: 'hint'} : {});
  back = setTimeout(() => {
    const a = square(from).getBoundingClientRect(), b = square(to).getBoundingClientRect(), piece = square(to).querySelector('svg');
    if (still.matches) return reset();
    square(to).style.zIndex = 2;
    piece.animate([{transform: 'none'}, {transform: `translate(${a.left - b.left}px,${a.top - b.top}px)`}], {duration: 260, easing: 'ease-in-out', fill: 'forwards'});
    back = setTimeout(reset, 260);
  }, 1100);
}
if (puzzles.length) {
  $('train').hidden = false; load(0);
  $('next').addEventListener('click', () => load(current + 1));
  $('help').addEventListener('click', () => {
    const p = puzzles[current], from = p.good[0][0].slice(0, 2); if (hinted) { reveal(p, p.good[0], false); $('next').focus({preventScroll: true}); return; }
    clearTimeout(back); hinted = true; picked = null; const state = pieces(p.fen); board(state, {[from]: 'hint'}); buttons();
    say('', 'Hint', `Move the ${FULL[state[from].toUpperCase()]} on ${from}.`);
  });
  $('board').addEventListener('click', e => {
    const sq = e.target.closest('button')?.dataset.sq, p = puzzles[current]; if (!sq || solved) return;
    clearTimeout(back); focus = [...$('board').children].findIndex(b => b.dataset.sq === sq);
    const state = pieces(p.fen), can = Object.keys(p.moves).filter(m => m.startsWith(sq));
    const tried = picked && Object.keys(p.moves).filter(m => m.startsWith(picked + sq)).sort((a, b) => p.moves[b] - p.moves[a])[0];
    if (tried) { const right = p.good.find(g => g[0] === tried); if (right) reveal(p, right, true); else miss(p, tried); }
    else if (can.length) { picked = sq; redraw(state, {[sq]: 'picked', ...Object.fromEntries(can.map(m => [m.slice(2, 4), 'can']))}); }
    else { picked = null; redraw(state); }
  });
  $('board').addEventListener('keydown', e => { const d = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8}[e.key]; if (!d) return; e.preventDefault();
    const to = focus + d; if (to < 0 || to > 63) return; const c = $('board').children; c[focus].tabIndex = -1; focus = to; c[to].tabIndex = 0; c[to].focus(); });
}

/* ---------- Tabs ---------- */
const tabs = [...document.querySelectorAll('[role=tab]')];
function open(tab) { tabs.forEach(t => { const on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; $(t.getAttribute('aria-controls')).hidden = !on; }); }
tabs.forEach((t, i) => {
  t.addEventListener('click', () => open(t));
  t.addEventListener('keydown', e => { const d = {ArrowLeft: -1, ArrowRight: 1}[e.key]; if (!d) return; e.preventDefault(); const next = tabs.at((i + d) % tabs.length); open(next); next.focus(); });
});

/* ---------- All ratings ---------- */
const r = data.ratings, since = d => month(Date.parse(d));
facts('ratings', [...['rapid', 'blitz', 'bullet', 'daily'].filter(k => r[k]).map(k => [k[0].toUpperCase() + k.slice(1), num(r[k].now), r[k].best && `Best: ${num(r[k].best)}, ${since(r[k].bestDay)}`]),
  r.puzzles && ['Puzzles, best', num(r.puzzles.best), since(r.puzzles.bestDay)]]);
$('updated').textContent = `Last updated on ${date(updated, {day: 'numeric', month: 'long', year: 'numeric'})}.`;

$('filters').addEventListener('change', render); $('filters').addEventListener('submit', e => e.preventDefault());
let width = innerWidth; addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; render(); } });
render(); document.querySelector('main').classList.remove('wait');
}

lab.data('/chess/data.json').then(start)
  .catch(e => { console.error(e); $('lead').textContent = 'The games could not be loaded. Reload the page to try again.'; document.querySelectorAll('main>section:not(.hero),.filters').forEach(n => n.hidden = true); });
}

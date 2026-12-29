# The aaronlab identity

This is the design guideline for everything on aaronlab.de. It is written so that a person or an AI who has never seen the site can build a page that belongs to it. Values here are exact: use them, do not approximate them.

**If you only read one section, read this one.**

1. Load the shared files `site/assets/brand.css` and `site/assets/brand.js`. Use their variables and classes. Never copy them, and never type a colour code into a page.
2. Every page works in two looks, dark (the default) and light. Check both.
3. Headlines are large, calm and in Source Serif. Everything else is Figtree. No other fonts.
4. The page is near-black or cream. Green is the accent, clay orange the second. Both appear in small doses.
5. Leave a lot of space. When in doubt, remove something.
6. A visitor must understand everything at first sight. If a chart or shape needs explaining, replace it.
7. Numbers are written 1.234,5. Times are written 25:30 or 1:05:00.
8. The reference for how it all comes together is the home page, `site/index.html`.
9. Section 12 shows right and wrong code side by side, and section 13 is a complete page to start from. Section 15 holds the logo.

The illustrated version of this guideline, for people, is `site/brand/index.html`. When a rule changes, change both.

## 1. Character

Quiet, confident, warm and precise. It feels like a well-made book that happens to be a modern website: generous margins, few words, one good picture, real numbers. Aaron's words for it: minimal, clean, sleek, modern, a little futuristic, simplistic.

| It is | It is not |
| --- | --- |
| Calm: one idea per section | Busy: widgets, badges and counters side by side |
| Warm: near-black and cream with a yellow undertone | Cold: pure black, pure white, blue-grey |
| Real: Aaron's own data and projects | Filler: invented facts, quotes or stock photos |
| Obvious: plain words, plain charts | Clever: things that need a legend to make sense |

Aaron has rejected these, so do not bring them back: cobalt blue, moving or tiled number widgets, decoration without a purpose, and themes with several competing colours.

The look is inspired by the calm of Anthropic's websites. It must stay Aaron's own: never use Anthropic's or Claude's logo, illustrations, photos or fonts.

## 2. Colour

Use the variable, not the code. The codes are for tools that cannot read CSS.

| Variable | Dark | Light | Use it for |
| --- | --- | --- | --- |
| `--page` | `#141412` | `#FAF7F0` | Page background, header |
| `--band` | `#1F1E1C` | `#F1ECE0` | A lighter section across the page, cards in the menu, tab bar |
| `--card` | `#282724` | `#FFFDF8` | A card on a band |
| `--line` | `#3B3A36` | `#DCD5C6` | Thin dividers, 1 px, and chart grid lines |
| `--ink` | `#FAF8F2` | `#1C1B17` | Headlines, figures, main text |
| `--quiet` | `#A19E94` | `#67635A` | Running text beside a headline, labels, captions |
| `--shade` | `#8F8C83` | `#CFC8B8` | Outline of buttons, fill inside drawn icons |
| `--mute` | `#6C6A62` | `#948B78` | Less important marks in a chart |
| `--button` / `--on-button` | `#FAF8F2` / `#1A1916` | `#1C1B17` / `#FAF7F0` | The main button and its text |
| `--button-2` | `#2D2C29` | `#ECE6D8` | The second button, hover areas |
| `--leaf` | `#A9C48A` | `#6F9550` | **Green accent**: marks, lines, bars |
| `--clay` | `#E08A5E` | `#C55A2C` | **Second accent**: marks, lines, bars |
| `--leaf-text` / `--clay-text` | `#B9D29C` / `#EDA27B` | `#47692F` / `#A8431A` | Accent colours when they are text |

The same in both looks:

| Variable | Code | Use it for |
| --- | --- | --- |
| `--leaf-panel` | `#A9C48A` | A single highlight, or the logo on green. Not a background for charts or figures |
| `--clay-panel` | `#E08A5E` | A single highlight. Not a background for charts or figures |
| `--on-panel` | `#1D211A` | Text and lines on both panels |
| `--window` / `--on-window` | `#FFFDF8` / `#1C1B17` | Old, together with `.window`. Not for new work |
| `--right` / `--wrong` | `#2C7A3F` / `#C3261B` | Correct and incorrect answers only, with white text |

**How much of each.** About 90% of a screen is page, band, ink and quiet. About 10% is colour: pictures and chart marks. Green comes first; clay joins when a second thing needs its own colour.

**Projects have a home colour.** Running is green (`--leaf`). Chess is clay (`--clay`). Keep that pairing in the main line of each project's charts.

Do:
- Put accent colour on data and on pictures.
- Use `--leaf-text` and `--clay-text` for coloured words. `--leaf` and `--clay` are too faint for small text in the light look.

Don't:
- Colour a headline, or one word inside it.
- Use green or clay for buttons. Buttons are ink on page, or page on ink.
- Use `--right` or `--wrong` as decoration.
- Add gradients. The only one allowed is the dark fade at the bottom of a picture that carries text.
- Add a new colour. If a chart needs a third series, use `--ink`, then `--mute`.

## 3. Type

| Role | Font | Size | Weight | Line height | Spacing |
| --- | --- | --- | --- | --- | --- |
| Page headline `h1` | Source Serif | `clamp(2.75rem, 6vw, 5.6rem)` | 500 | 1.06 | -0.022em |
| Section headline `h2` | Source Serif | `clamp(2.3rem, 4.1vw, 3.9rem)` | 500 | 1.1 | -0.022em |
| Item headline `h3` | Source Serif | `clamp(1.55rem, 2.1vw, 2rem)` | 500 | 1.2 | -0.022em |
| Figure `.fig` | Source Serif | 1.6rem to 3.1rem | 500 | 1.05 to 1.2 | -0.022em |
| Text beside a headline | Figtree | `clamp(1.18rem, 1.55vw, 1.42rem)`, `--quiet` | 400 | 1.5 | 0 |
| Body | Figtree | 1.125rem, 1.06rem on a phone | 400 | 1.55 | 0 |
| Label, caption | Figtree | 0.98rem to 1.02rem, `--quiet` | 400 | 1.3 | 0 |
| Button, tab | Figtree | 1rem to 1.125rem | 500 | 1 | 0 |

- Source Serif is always set with `font-variation-settings:"opsz" 20`. This keeps the letters sturdy at large sizes. `h1`, `h2`, `h3` and `.fig` already have it.
- Both fonts are free (SIL Open Font Licence) and stored in `site/assets/fonts/`. Never load a font from another company's server.
- Lines of text are at most 46 to 60 characters long (`max-width:46ch`).
- Nothing on a page is smaller than 0.875rem, and that size is only for chart axes. The one exception is the letters and numbers on the edge of the chess board.

Don't use capitals for whole words, italics or bold inside headlines, a small label above every headline, a monospaced font, or centred running text.

## 4. Space and shape

- **Page width:** `.wrap` is at most 1400 px, with a margin of 20 px on a phone, growing to 64 px.
- **Between sections:** `clamp(80px, 9vw, 136px)`. **Inside a band:** `clamp(84px, 11vw, 176px)` above and below.
- **Between a headline and its text:** 14 to 24 px. **Between text and its button:** 24 to 28 px.
- **Corners:** the larger the thing, the rounder it is. Picture cards `clamp(26px, 2.6vw, 38px)`, menu cards 18 px, pictures inside cards 14 px, buttons 12 px, bars in a chart at most 6 px.
- **Lines:** 1 px in `--line`. A line separates items in a list. It never goes around a card.
- **Shadow:** none. Space and a thin line separate things.
- **Alignment:** left.

**Widths to design for:** 360, 375, 820, 1280 and 1440 px. The page changes at 640 px (phone) and 1020 px (tablet). Nothing ever scrolls sideways.

## 5. Building a page

Every page starts like this:

```html
<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<title>Aaron's chess</title>
<meta name="description" content="One plain sentence about the page.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="/assets/icon.svg?v=2" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/icon-180.png?v=2">
<script src="/assets/brand.js?v=17"></script>
<link rel="stylesheet" href="/assets/brand.css?v=13">
<link rel="stylesheet" href="chess.css?v=1">
</head>
<body>
<header class="bar"></header><script>lab.header()</script>
<main> … </main>
<footer><div class="wrap"><span>aaronlab.de</span></div></footer>
</body>
</html>
```

`brand.js` comes first and is not deferred, so the page never flashes in the wrong look. `lab.header()` draws the logo, the Projects menu, the way to sign in (a person icon on a phone) and the light/dark switch. Raise `?v=` whenever a shared file changes, on every page that loads it.

**A new project** needs one entry in `lab.projects` at the top of `brand.js`. It then appears in the menu and as a row under "My projects" on the home page, with its text. A project on a subdomain also gets `url`, its full address, and `menuOnly:true` leaves out the row on the home page. It needs a `draw` for its menu card (section 7). To give the row a live sentence and a drawing, add the project to `live` in `site/index.html`.

What `brand.js` offers a page:

| Call | Result |
| --- | --- |
| `lab.num(1234.5, 1)` | `1.234,5` |
| `lab.clock(1530)` | `25:30`, and `1:05:00` from an hour |
| `lab.data('/chess/data.json')` | The data file, loaded once |
| `lab.el('p', 'quiet', 'Text')` | An element with a class and safe text |
| `addEventListener('lab:look', …)` | Runs when the visitor switches the look |

### Components

| Class | What it is |
| --- | --- |
| `.wrap` | Centres content at the page width |
| `.hero` | The opening: headline left, quiet text right |
| `.quiet` | Secondary text |
| `.fig` | A large figure in Source Serif |
| `.button` | Main button. One per screen |
| `.button.soft` | Second button next to the main one |
| `.button.line` | Small outlined button at the end of an item |
| `.band` | A lighter section across the full width |
| `.two` | Two columns inside a section, with the space above and below. Use it as `.wrap.two` in a `.band` |
| `.tabs` with `role="tablist"` | Choose between two to four views |
| `.stage`, `.window` | Old: a coloured panel with a white window. No page uses them any more; do not bring them back |
| `.tip` | The small box with the exact value of a chart mark |
| `.pic` with `.photo` | A picture card with a figure at the bottom left |
| `.icon` | A drawn icon, 104 px, line 2,6, one quiet fill |

```html
<div class="buttons">
  <a class="button" href="/running/">See my running</a>
  <a class="button soft" href="/chess/">See my chess</a>
</div>

<section class="wrap" aria-label="Key figures">
  <dl class="facts"><div><dt>Rapid rating</dt><dd class="fig">963</dd></div></dl>
</section>
```

**Charts and figures sit straight on the page**, in both looks: no coloured panel, no white window, no box, no picture beside a single figure. Aaron rejected the orange panel behind the chess chart on 25 December 2026 and asked for something sleeker. `.facts` is styled as in section 13.

### Shape of a dashboard page

1. **Headline that says the result**, written from the data: "One month stands out". One quiet sentence below it. It never praises: on 29 December 2026 Aaron found a big opening about getting faster too much like bragging. The running page therefore opens with one line, the best time, then the key figures and the chart.
2. **The one chart that proves it**, large.
3. **Three or four key figures**, without boxes around them.
4. **Sections of two columns:** headline and one sentence at the left, chart or list at the right. On a phone they stack.
5. **Details last**, closed until someone opens them: tables, notes on the data.

Use one `.band` to mark the most important section, not several.

## 6. Charts

- Draw charts as SVG or plain HTML, without a library.
- The headline of the section says what the chart shows. The chart itself has no title, only a unit: "Kilometres each month".
- One main series in the project's colour (`--leaf` or `--clay`). Comparison in `--ink`, everything else in `--mute`.
- Lines are 2.5 to 3.5 px with round ends. Bars have rounded tops, 6 px at most. Points are 10 to 12 px wide with a 2 px edge in the background colour.
- Grid: at most four horizontal lines, 1 px, `--line`. No vertical lines, no frame, no axis line.
- Axis text: Figtree 0.875rem, `--quiet`. Name only the first, the last and the best value directly in the chart, in `--ink`.
- Bars start at zero. When "better" means "lower", as with running times, say so in words.
- On hover, touch and keyboard focus, show the exact value in a small box: `--ink` background, `--page` text, 10 px corners.
- Never pie charts, 3D charts, dual axes, or colour as the only way to tell two things apart.
- Set colours with `var(--…)` in SVG attributes or CSS, so that a chart follows the switch without being redrawn.

## 7. Pictures and icons

- Pictures are rendered scenes of the real subject: a running track, a chess board. Simple shapes, soft light from one side, matte grass green and clay red. The two project pictures are a pair: running is a clay track on grass, chess is a clay board with a green diagonal, the path a bishop runs. Nothing is glossy.
- Every picture exists twice with the same framing: evening light for the dark look, daylight for the light look (`track-night.jpg` and `track-day.jpg`). They sit in the text of a page, never in the menu.
- **One big picture per page.** On the home page that is the logo as a sculpture. Aaron found three large project pictures below it too colourful and scattered, so the projects are a calm list: name, one sentence, a small drawing of the last twelve months in grey with only the newest mark in the project's colour. Do not bring picture tiles back there.
- **Menu cards** all look the same: name, a few words, the address, and one small drawing at the bottom right. No photos, no live figures. Aaron asked for this on 29 December 2026.
- **Menu drawings** are `draw` in `lab.projects`: a field of 96 by 96 filled almost to the edge, lines 3 wide in `--ink` with round ends (`brand.css` sets this), and exactly one filled shape with `class="tint"`, always green. Three to six simple shapes that show the subject at a glance, straight from the front. The filled shape comes first, so the lines lie on top.
- **The logo as a sculpture** is the signature picture, with the sun behind it in the light look and the moon in the dark one (`arch.css`). The switch lets one sink and the other rise. Aaron chose it on 29 December 2026 over a scene with a running track and a chess bishop. It belongs to the first screen of the home page and to the picture shown when a link is shared (`share.jpg`, 1200 by 630 px). It is not used on project pages. The page for addresses that do not exist (`404.html`) shows the same picture with one line of text and a button, nothing else.
- Rendered pictures: no stock photos, no real people, no text inside pictures, no pictures of other brands' products.
- Aaron's own photos are welcome on the travel page. Remove their location data first, and show no other person who can be recognised.
- Icons look drawn by hand: one line weight, slightly imperfect curves, one area filled with `--shade`. Use one per section at most. No emoji, no icon sets.

- **Light or dark** follows the clock of the visitor's device: light from 9:00 to 18:00, dark otherwise (`lab.byHour`). What someone picks with the switch holds until the next of these two times.
- **The clock** stands next to the logo, small and quiet, with seconds. On phones it takes the place of the word aaronlab.
- **The account** is in one place only: the unknown person in the header. It is always grey. When someone is signed in, the username stands next to it. No page shows its own sign-in or "signed in as".

## 8. Movement

- Movement answers something the visitor did: a menu that opens, a tab, a hover. One exception: list items light up softly as they scroll into view.
- Opening and closing takes 0.5 s with `cubic-bezier(.2,.8,.2,1)`. Colour changes take 0.2 s. When the look changes, the sun in the switch turns into the moon and the new look spreads across the page from there in 0.75 s. Where a browser can't do that, or the visitor asked for less movement, it changes at once. Things that arrive together follow each other by 0.07 s.
- From page to page, the header stays in place, the old page fades out in 0.16 s and the new one glides up by 18 px in 0.46 s. `brand.css` does this for every page that loads it.
- On the home page, the sun or moon rises once when the page opens.
- Nothing bounces, spins, loops or counts up.
- All movement is off under `prefers-reduced-motion: reduce`.

## 9. Words and numbers

- The site speaks as Aaron, in the first person and in English: "I build small projects here and share them as I go."
- Short, plain sentences. No marketing words, no exclamation marks, no jargon without an explanation.
- Buttons say what happens: "See my running", not "Learn more". No arrows at the end of button text.
- Headlines in sentence case: "What I'm working on". Use the curly apostrophe ’ on the page.
- Decimal comma and point for thousands, everywhere: 1.234,5 km, 4.769 games, a rating of 1.042. In JavaScript: `lab.num()`.
- Units after a space: 120 km. Pace: 5:30 /km. Percent: 52%.
- Never invent a fact about Aaron. If something is missing, leave it out.

## 10. For everyone

- Text contrast is at least 4.5:1, large figures and chart marks at least 3:1, in both looks.
- Everything works with a keyboard, with a visible outline (2 px, `--leaf`).
- Buttons and links are at least 44 px high.
- Charts have a text alternative that says the result, not only "chart".
- Pages load nothing from other companies' servers. Visits are only noted on Aaron's own server, without cookies or internet addresses (see the admin panel in `README.md`).

## 11. Before you call it done

- [ ] Looked at the page in dark and light, at 360, 820 and 1440 px, in a real browser
- [ ] No sideways scrolling, no cut-off text, no errors in the console
- [ ] No colour codes in the page's own files. The one exception is the chess board: `#F1ECE0` and `#B8AC96` for its squares, in both looks
- [ ] Every number in the 1.234,5 format
- [ ] Works by keyboard; the look switch changes everything, charts included
- [ ] Put next to the home page, it is clearly the same site
- [ ] One thing removed that was not needed

## 12. Right and wrong, in code

**Colours come from variables.**

```css
/* right */ .note{color:var(--quiet);background:var(--band)}
/* wrong */ .note{color:#888;background:#222}   /* invented greys, and broken in the light look */
```

**Headlines say the result and stay in one colour.**

```html
<!-- right --> <h2>One busy month stands out</h2>
<!-- wrong --> <p class="label">STATISTICS</p><h2>Monthly <em style="color:#a9c48a">distance</em> overview</h2>
```

**Buttons name the action.**

```html
<!-- right --> <a class="button" href="/chess/">See my chess</a>
<!-- wrong --> <a class="button" style="background:var(--clay)" href="/chess/">Learn more →</a>
```

**Numbers go through `lab.num`.**

```js
lab.num(1234.5, 1) + ' km'      // right: 1.234,5 km
(1234.5).toFixed(1) + ' km'     // wrong: 1234.5 km
```

**Lists use lines, not boxes.**

```css
/* right */ .item{padding:26px 0;border-top:1px solid var(--line)}
/* wrong */ .item{padding:26px;border:1px solid var(--line);border-radius:12px;box-shadow:0 2px 8px #0003}
```

**Text from data is set as text.** `lab.el` does this. Never put it into `innerHTML`.

## 13. A complete page to start from

This page follows every rule above. Save it as `site/<project>/index.html`, change the words and the data, and keep the structure. The figures are placeholders.

```html
<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<title>Example | Aaron's lab</title>
<meta name="description" content="One plain sentence about the page.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="/assets/icon.svg?v=2" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/icon-180.png?v=2">
<script src="/assets/brand.js?v=17"></script>
<link rel="stylesheet" href="/assets/brand.css?v=13">
<style>
.two .quiet{max-width:46ch;margin-top:18px}
.facts{display:flex;flex-wrap:wrap;gap:24px clamp(40px,7vw,110px)}
.facts dt{color:var(--quiet);font-size:1rem}
.facts dd{font-size:clamp(1.9rem,3.3vw,3.1rem);line-height:1.1}
.chart{width:100%;height:auto;overflow:visible}
.chart text{fill:var(--quiet);font:400 14px Figtree,sans-serif}
.chart .best{fill:var(--ink)}
</style>
</head>
<body>
<header class="bar"></header><script>lab.header()</script>
<main>
  <section class="wrap hero">
    <h1>The headline<br>says the result</h1>
    <p class="quiet">One quiet sentence says where the numbers come from.</p>
  </section>

  <div class="wrap">
    <dl class="facts">
      <div><dt>First figure</dt><dd class="fig" id="first"></dd></div>
      <div><dt>Second figure</dt><dd class="fig" id="second"></dd></div>
    </dl>
  </div>

  <section class="band"><div class="wrap two">
    <div>
      <h2>One month stands out</h2>
      <p class="quiet">Kilometres each month.</p>
    </div>
    <svg class="chart" viewBox="0 0 640 260" role="img" aria-label="May was the highest month with 48 kilometres" id="chart"></svg>
  </div></section>
</main>
<footer><div class="wrap"><span>aaronlab.de</span></div></footer>
<script>
first.textContent = lab.num(1234.5, 1) + ' km';
second.textContent = lab.clock(1530);

const months = [['Jan', 12], ['Feb', 18], ['Mar', 9], ['Apr', 22], ['May', 48], ['Jun', 16]];
const svg = (name, set, text) => {
  const n = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const k in set) n.setAttribute(k, set[k]);
  if (text) n.textContent = text;
  chart.append(n);
};
const best = Math.max(...months.map(m => m[1])), floor = 220, tall = 180;
[0, .5, 1].forEach(p => svg('path', {d: `M0 ${floor - p * tall}H640`, stroke: 'var(--line)'}));
months.forEach(([name, km], i) => {
  const h = km / best * tall, x = i * 108 + 22, top = floor - h;
  svg('path', {d: `M${x} ${floor}V${top + 6}q0-6 6-6h44q6 0 6 6V${floor}z`, fill: 'var(--leaf)'});
  svg('text', {x: x + 28, y: 246, 'text-anchor': 'middle'}, name);
  if (km === best) svg('text', {x: x + 28, y: top - 12, 'text-anchor': 'middle', class: 'best'}, lab.num(km) + ' km');
});
</script>
</body>
</html>
```

## 14. A brief for an AI agent

Give this to an agent together with the task:

> Read `CLAUDE.md` and `BRAND.md` completely before you design anything. Open the home page in a browser, in the dark and the light look, and keep it open as your reference. Start from the complete page in section 13. Use the shared files, never a copy. Do not add a colour, font, component or effect that `BRAND.md` does not name. Compare your screenshots with the home page at 360, 820 and 1440 px, go through the checklist in section 11, and remove one thing before you show it.

If a task needs something this document does not cover, take the calmest solution that uses the existing parts, and tell Aaron what you added so that the rule can be written down here.

## 15. The logo

A letter A for Aaron and aaronlab. Its top is the bend of a running track, and the green shape inside is the second lane. Aaron chose it on 25 December 2026.

It is always these two lines, on a field of 100 by 100:

```html
<svg viewBox="0 0 100 100" fill="none" stroke-linecap="round" stroke-linejoin="round">
  <path d="M13 88L31 34C38 9 62 9 69 34L87 88" stroke="#FAF8F2" stroke-width="13"/>
  <path d="M37 88L46.5 53C48 47 52 47 53.5 53L63 88" stroke="#A9C48A" stroke-width="10"/>
</svg>
```

| Where | Outer line | Inner lane |
| --- | --- | --- |
| On dark | `#FAF8F2` (`--ink`) | `#A9C48A` (`--leaf`) |
| On light | `#1C1B17` (`--ink`) | `#6F9550` (`--leaf`) |
| On a green or clay panel, or printed in one colour | `#1D211A` (`--on-panel`) | The same colour as the outer line |

- **On a page**, `lab.header()` draws it. Never paste it into a page. Its shape is stored once, in `brand.js`.
- **With the name:** the logo stands left of "aaronlab", in lower case, Source Serif, weight 560, spacing -0.025em. The logo is 30 px wide beside 1.6rem text, 27 px on a phone. The gap is 9 to 12 px.
- **On its own:** as the browser icon (`site/assets/icon.svg`) and the phone icon (`site/assets/icon-180.png`). There it always sits on `#141412`, in the dark colours, in both looks.
- **Space around it:** at least a quarter of its width on every side.
- **Smallest size:** 16 px. In a square icon, the logo fills 76% of the tile for browsers and 64% for phones and app icons.

Don't change the two line widths, stretch, tilt or outline it, add a dot, a shadow or a gradient, swap the two colours, use clay in it, or put it on a busy picture. Don't write the name in capitals or as "AaronLab".

When the logo files change, raise `?v=` on the icon links of every page.

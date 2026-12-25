'use strict';
const $ = (id) => document.getElementById(id);
const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Menü: auf dem Telefon aufklappen; der Kopf weicht beim Lesen nach unten aus. */
const kopf = $('kopf'), menueknopf = $('menueknopf');
function menue(offen) {
  kopf.classList.toggle('offen', offen);
  document.body.classList.toggle('fest', offen);
  $('main').inert = offen;
  menueknopf.setAttribute('aria-expanded', offen);
}
menueknopf.addEventListener('click', () => menue(!kopf.classList.contains('offen')));
$('menue').addEventListener('click', (e) => { if (e.target.closest('a')) menue(false); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && kopf.classList.contains('offen')) { menue(false); menueknopf.focus(); }
});
matchMedia('(min-width: 1200px)').addEventListener('change', () => menue(false));

/* Die sechs Kollektionen hängen als Kiesel an einem Reif. */
for (const k of KOLLEKTIONEN) {
  const li = document.createElement('li');
  const knopf = document.createElement('button');
  knopf.type = 'button';
  knopf.className = 'anhaenger';
  knopf.setAttribute('aria-label', `${k.titel} ansehen`);
  const oese = document.createElement('i');
  oese.className = 'oese';
  const kiesel = document.createElement('span');
  kiesel.className = 'kiesel';
  const bild = new Image(k.bilder[0][0], k.bilder[0][1]);
  bild.loading = 'lazy';
  bild.src = pfad(k, 0);
  bild.alt = '';
  const name = document.createElement('span');
  name.className = 'name';
  name.textContent = k.titel;
  kiesel.append(bild);
  knopf.append(oese, kiesel, name);
  knopf.addEventListener('click', () => zeige(k));
  li.append(knopf);
  $('kette').append(li);
}
function pfad(k, i) { return `bilder/${k.ordner}/bild${i + 1}.webp`; }

/* Haptik: Anhänger pendeln, wenn man sie streift oder die Seite bewegt. */
if (!ruhig) {
  const pendel = [...document.querySelectorAll('.anhaenger')].map((el, i) => ({ el, w: 0, v: 0, traege: 1 + (i % 3) * 0.18 }));
  let laeuft = false;
  const schritt = () => {
    let aktiv = false;
    for (const p of pendel) {
      p.v += -0.022 / p.traege * p.w;
      p.v *= 0.965;
      p.w += p.v;
      if (Math.abs(p.w) < 0.02 && Math.abs(p.v) < 0.02) p.w = p.v = 0; else aktiv = true;
      p.el.style.setProperty('--w', `${p.w.toFixed(2)}deg`);
    }
    laeuft = aktiv;
    if (aktiv) requestAnimationFrame(schritt);
  };
  const stoss = (p, kraft) => {
    p.v = Math.max(-1.1, Math.min(1.1, p.v + kraft));
    if (!laeuft) { laeuft = true; requestAnimationFrame(schritt); }
  };
  for (const p of pendel) {
    p.el.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') stoss(p, -e.movementX * 0.012); });
    p.el.addEventListener('pointerdown', () => stoss(p, 0.5));
  }
  let letzte = scrollY;
  addEventListener('scroll', () => {
    const d = scrollY - letzte;
    letzte = scrollY;
    pendel.forEach((p, i) => {
      const r = p.el.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) stoss(p, (i % 2 ? 1 : -1) * Math.max(-40, Math.min(40, d)) * 0.003);
    });
  }, { passive: true });
  setTimeout(() => pendel.slice(0, 2).forEach((p, i) => stoss(p, i ? -0.7 : 0.45)), 900);
}

let letzteLage = scrollY;
addEventListener('scroll', () => {
  const d = scrollY - letzteLage;
  if (Math.abs(d) < 6) return;
  kopf.classList.toggle('weg', d > 0 && scrollY > 120);
  kopf.classList.toggle('unterwegs', scrollY > 40);
  letzteLage = scrollY;
}, { passive: true });

/* Eine Kollektion ansehen. Zurück im Browser schließt sie wieder. */
const schau = $('schau'), lupe = $('lupe');
let aktuell, stelle = 0;
function zeige(k) {
  aktuell = k;
  $('schau-titel').textContent = k.titel;
  $('schau-andere').replaceChildren(...KOLLEKTIONEN.filter((a) => a !== k).map((a) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = a.titel;
    b.addEventListener('click', () => zeige(a));
    return b;
  }));
  $('schau-bilder').replaceChildren(...k.bilder.map(([b, h], i) => {
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.style.setProperty('--v', (b / h).toFixed(3));
    const bild = new Image(b, h);
    bild.loading = 'lazy';
    bild.alt = `${k.titel} – Bild ${i + 1}`;
    bild.src = pfad(k, i);
    knopf.append(bild);
    knopf.addEventListener('click', () => { blaettere(i); lupe.showModal(); });
    return knopf;
  }));
  if (!schau.open) {
    history.pushState({ schau: true }, '');
    schau.showModal();
    document.body.classList.add('fest');
  }
  schau.scrollTop = 0;
  $('schau-zu').focus();
}
$('schau-zu').addEventListener('click', () => history.back());
schau.addEventListener('cancel', (e) => { if (e.target === schau) { e.preventDefault(); history.back(); } });
schau.addEventListener('close', () => {
  document.body.classList.remove('fest');
  if (history.state?.schau) history.back();
});
addEventListener('popstate', () => { if (lupe.open) lupe.close(); if (schau.open) schau.close(); });
if (history.state?.schau) history.replaceState(null, '');

/* Ein Bild groß ansehen: Knöpfe, Pfeiltasten oder wischen. */
function blaettere(i) {
  if (i < 0 || i >= aktuell.bilder.length) return;
  stelle = i;
  $('lupe-titel').textContent = aktuell.titel;
  const bild = $('lupe-bild');
  const [b, h] = aktuell.bilder[i];
  bild.width = b;
  bild.height = h;
  bild.style.setProperty('--v', (b / h).toFixed(3));
  bild.src = pfad(aktuell, i);
  bild.alt = `${aktuell.titel} – Bild ${i + 1}`;
  $('lupe-vor').setAttribute('aria-disabled', i === 0);
  $('lupe-nach').setAttribute('aria-disabled', i === aktuell.bilder.length - 1);
}
$('lupe-zu').addEventListener('click', () => lupe.close());
$('lupe-vor').addEventListener('click', () => blaettere(stelle - 1));
$('lupe-nach').addEventListener('click', () => blaettere(stelle + 1));
lupe.addEventListener('click', (e) => { if (e.target === lupe) lupe.close(); });
lupe.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') blaettere(stelle - 1);
  if (e.key === 'ArrowRight') blaettere(stelle + 1);
});
let startX = 0;
lupe.addEventListener('touchstart', (e) => { startX = e.changedTouches[0].clientX; }, { passive: true });
lupe.addEventListener('touchend', (e) => {
  const d = startX - e.changedTouches[0].clientX;
  if (Math.abs(d) > 50) blaettere(stelle + Math.sign(d));
}, { passive: true });

/* Entwurf: Das Formular sendet nichts und sagt das auch. */
$('nachricht').addEventListener('submit', (e) => {
  e.preventDefault();
  $('hinweis').textContent = 'Dies ist ein Entwurf. Ihre Nachricht wurde nicht gesendet.';
});

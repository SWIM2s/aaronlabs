// The exact value of a day in the chart: with the mouse, a finger or the arrow keys.
const chart = document.querySelector('.chart'), days = [...chart.querySelectorAll('[data-tip]')];
const tip = lab.el('div', 'tip');
tip.hidden = true;
tip.setAttribute('role', 'status');
document.body.append(tip);
let at = -1;
const show = i => {
  days[at]?.classList.remove('on');
  at = i;
  const day = days[i];
  tip.hidden = !day;
  if (!day) return;
  day.classList.add('on');
  tip.replaceChildren(lab.el('b', '', day.dataset.tip), day.dataset.day);
  const field = day.getBoundingClientRect(), own = tip.getBoundingClientRect();
  tip.style.left = Math.max(8, Math.min(innerWidth - own.width - 8, field.x + field.width / 2 - own.width / 2)) + 'px';
  tip.style.top = Math.max(8, field.y - own.height - 6) + 'px';
};
const under = event => show(days.indexOf(event.target.closest('[data-tip]')));
chart.addEventListener('pointermove', under);
chart.addEventListener('pointerdown', under);
chart.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') show(-1) });
chart.addEventListener('focus', () => { if (chart.matches(':focus-visible')) show(days.length - 1) });
chart.addEventListener('blur', () => show(-1));
chart.addEventListener('keydown', event => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (step) { event.preventDefault(); show(Math.max(0, Math.min(days.length - 1, at + step))) }
  if (event.key === 'Escape') show(-1);
});
addEventListener('scroll', () => { if (at >= 0) show(-1) }, { passive: true });

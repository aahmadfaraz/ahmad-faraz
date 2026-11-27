import { env, pageTop } from './core/env.js';
import { onFrame } from './core/ticker.js';
import { sync, visit, rememberChapter, toast, foundCount, UNKNOWNS } from './core/memory.js';
import { initCompile } from './scenes/compile.js';
import { initThink } from './scenes/think.js';
import { initReleases } from './scenes/releases.js';
import { initWork } from './scenes/work.js';
import { initReceipts, initElastic, initShip } from './scenes/receipts.js';
import { initDevtools } from './tools/devtools.js';

const root = document.documentElement;
const $ = (s) => document.querySelector(s);
const sections = [...document.querySelectorAll('main > section')];
const LABELS = { compile: 'Compile', think: 'How I think', releases: 'Releases', work: 'Shipped', receipts: 'Receipts', highlights: 'Highlights', ship: 'Contact' };

sync();

const compile = initCompile($('#compile'));
initThink($('#think'));
const releases = initReleases($('#releases'));
initWork($('#work'));
initReceipts($('#receipts'));
initElastic($('#highlights'));
initShip($('#ship'));

/* Reveal on enter */
const revealIO = new IntersectionObserver((entries) => {
  entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); revealIO.unobserve(e.target); } });
}, { rootMargin: '0px 0px -12% 0px' });
document.querySelectorAll('.chapter, .project__head, .merge, .flow, .extract, .project__body, .shelf, .reviews, .ship__home, .ship__plain').forEach((el) => el.setAttribute('data-reveal', ''));
document.querySelectorAll('.hl__item, .shelf__item, .review, .facts > div').forEach((el) => {
  el.setAttribute('data-reveal', '');
  el.style.setProperty('--rd', `${[...el.parentElement.children].indexOf(el) * 90}ms`);
});
document.querySelectorAll('[data-reveal]').forEach((el) => revealIO.observe(el));

/* Section geometry, nav state, chrome theme */
let geo = [];
const measure = () => {
  env.vw = window.innerWidth; env.vh = window.innerHeight;
  geo = sections.map((s) => ({ id: s.id, el: s, top: pageTop(s), h: s.offsetHeight }));
  compile?.measure?.();
  releases?.measure?.();
};
measure();
window.addEventListener('resize', measure);
window.addEventListener('load', measure);
new ResizeObserver(measure).observe(document.querySelector('main'));

const navLinks = [...document.querySelectorAll('[data-nav]')];
const crumb = $('[data-crumb]');
const crumbBtn = $('[data-crumb-btn]');
const tree = $('#tree');
const setTree = (open) => { tree.classList.toggle('is-open', open); crumbBtn.setAttribute('aria-expanded', String(open)); };
crumbBtn.addEventListener('click', () => setTree(!tree.classList.contains('is-open')));
tree.addEventListener('click', (e) => { if (e.target.closest('a')) setTree(false); });
document.addEventListener('pointerdown', (e) => { if (!tree.contains(e.target) && !crumbBtn.contains(e.target)) setTree(false); });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') setTree(false); });
const dockLinks = [...document.querySelectorAll('.dock [data-nav]')];
const pill = $('.dock__pill');
let current = ''; let chrome = ''; let atTop = null;

const sectionAt = (y) => geo.find((g) => y >= g.top && y < g.top + g.h) || geo[geo.length - 1];

onFrame(() => {
  const y = env.scrollY;
  const top = y < env.vh * 0.55;
  if (top !== atTop) { atTop = top; root.classList.toggle('at-top', top); }

  const under = sectionAt(y + 32);
  const theme = under?.id === 'releases' && releases ? releases.theme() : under?.el.dataset.theme || 'light';
  if (theme !== chrome) {
    chrome = theme;
    root.dataset.chrome = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#0F0F0E' : '#EDEAE3';
  }

  const act = sectionAt(y + env.vh * 0.42)?.id;
  if (act && act !== current) {
    current = act;
    navLinks.forEach((a) => a.setAttribute('aria-current', String(a.dataset.nav === act)));
    crumb.textContent = navLinks.find((a) => a.dataset.nav === act)?.textContent.replace(/^[├└─\s\d]+/, '').trim() || act;
    const dockId = act === 'highlights' ? 'receipts' : act;
    const i = dockLinks.findIndex((a) => a.dataset.nav === dockId);
    if (i >= 0) {
      dockLinks.forEach((a) => a.setAttribute('aria-current', String(a.dataset.nav === dockId)));
      pill?.style.setProperty('--pill-x', `${i * 100}%`);
    }
    rememberChapter(act);
  }
});

const go = (id) => {
  const g = geo.find((x) => x.id === id);
  if (!g) return;
  window.scrollTo({ top: g.top, behavior: env.reduced ? 'auto' : 'smooth' });
  history.replaceState(null, '', `#${id}`);
};
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href').slice(1);
    if (!geo.some((g) => g.id === id)) return;
    e.preventDefault();
    go(id);
    if (id !== 'compile') setTimeout(() => document.getElementById(id)?.querySelector('h2, h1')?.focus?.({ preventScroll: true }), 600);
  });
});
document.querySelectorAll('main h2').forEach((h) => h.setAttribute('tabindex', '-1'));

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input, textarea, dialog')) return;
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= sections.length) { go(sections[n - 1].id); e.preventDefault(); }
});

/* Context cursor: says what a press will do */
if (!env.coarse) {
  const cur = $('.cursor');
  const label = cur.querySelector('.cursor__label');
  let shown = '';
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    cur.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
    const t = e.target.closest?.('[data-cursor]')?.dataset.cursor || '';
    if (t !== shown) {
      shown = t;
      if (t) label.textContent = t;
      cur.classList.toggle('is-on', !!t);
    }
  }, { passive: true });
  document.addEventListener('pointerleave', () => cur.classList.remove('is-on'));
  window.addEventListener('scroll', () => { if (shown) { shown = ''; cur.classList.remove('is-on'); } }, { passive: true });
}

/* Platform switch also reshapes the logo */
const logo = $('.bar__logo .squircle-path');
window.addEventListener('platform:change', () => {
  logo.setAttribute('d', env.platform === 'android'
    ? 'M16 2A14 14 0 1 1 16 30A14 14 0 1 1 16 2Z'
    : 'M16 2C27 2 30 5 30 16S27 30 16 30 2 27 2 16 5 2 16 2Z');
});

/* Hot reload / restart hooks */
const replay = () => {
  const vh = window.innerHeight;
  document.querySelectorAll('[data-reveal]').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.bottom > 0 && r.top < vh) { el.classList.remove('is-in'); void el.offsetWidth; el.classList.add('is-in'); }
  });
  document.querySelectorAll('.frame.is-active').forEach((f) => { f.classList.remove('is-active'); void f.offsetWidth; f.classList.add('is-active'); });
  document.querySelectorAll('.jelly .ch').forEach((c, i) => c.animate?.([{ transform: 'translateY(0)' }, { transform: 'translateY(-10px)' }, { transform: 'translateY(0)' }], { duration: 420, delay: i * 30, easing: 'cubic-bezier(.16,1,.3,1)' }));
};
const restart = () => {
  window.scrollTo({ top: 0, behavior: 'auto' });
  compile?.restart();
};
initDevtools({ restart, replay });

/* A page with memory */
const prev = visit();
if (prev && !location.hash) {
  const found = foundCount();
  const last = prev.last && prev.last !== 'compile' ? prev.last : null;
  setTimeout(() => {
    let msg = 'Welcome back.';
    if (found) msg += ` <b>${found}/${UNKNOWNS.length}</b> unknown unknowns found so far.`;
    if (last) msg += ` Last time you stopped at <a href="#${last}" data-resume-link>${LABELS[last]}</a>.`;
    toast(msg, 6500);
    document.querySelector('[data-resume-link]')?.addEventListener('click', (e) => { e.preventDefault(); go(last); });
  }, 2200);
}

if (location.hash) {
  const id = location.hash.slice(1);
  requestAnimationFrame(() => { measure(); const g = geo.find((x) => x.id === id); if (g) window.scrollTo(0, g.top); });
}

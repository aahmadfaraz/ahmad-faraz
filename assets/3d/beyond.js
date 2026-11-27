import { createRenderer, perspective, lookAt, multiply } from './gl.js';
import * as S from './scenes.js';
import { GALLERIES } from '../js/data.js';

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const smooth = S.smooth;

const canvas = $('.stage');
const wires = $('.wires');
const wctx = wires.getContext('2d');
const R = createRenderer(canvas, S.N, S.UV);
if (!R) root.classList.add('nogl');

const sections = $$('[data-ch]');
const navLinks = $$('[data-nav]');
const view = { mobile: false, aspect: 1, reduced, pointer: [0, 0], drag: [0, 0], active: -1, wts: [], ot: 0 };
const Q0 = 0.1;
let W = 0, H = 0, starts = [], pinEnd = 0, own3 = 1, dpr = Math.min(devicePixelRatio || 1, 1.75);
if (R?.software) dpr = 1;

function measure() {
  W = innerWidth; H = innerHeight;
  view.mobile = W < 760; view.aspect = W / H;
  starts = sections.map((s) => s.getBoundingClientRect().top + scrollY);
  pinEnd = starts[starts.length - 1] + sections[sections.length - 1].offsetHeight - H;
  own3 = Math.max(1, sections[3].offsetHeight - H);
  if (R) R.resize(W, H, dpr);
  worldEls?.forEach((el) => { el._w = 0; });
  wires.width = Math.round(W * Math.min(devicePixelRatio || 1, 2)); wires.height = Math.round(H * Math.min(devicePixelRatio || 1, 2));
}

/* scroll → chapter, local progress q, morph m */
function locate(y) {
  let k = 0;
  for (let i = 0; i < starts.length; i++) if (y >= starts[i] - 1) k = i;
  const next = k + 1 < starts.length ? starts[k + 1] : Infinity;
  const T = H;
  const endOwn = next === Infinity ? pinEnd : next - T;
  const q = clamp((y - starts[k]) / Math.max(1, endOwn - starts[k]));
  let m = next === Infinity ? 0 : clamp((y - (next - T)) / T);
  if (reduced) m = m > 0.5 ? 1 : 0;
  if (m >= 1 && k + 1 < starts.length) return { k: k + 1, q: 0, m: 0 };
  return { k, q, m };
}

/* camera + projection */
const Pm = new Float32Array(16), Vm = new Float32Array(16), VP = new Float32Array(16);
function project(p) {
  const x = p[0], y = p[1], z = p[2];
  const cx = VP[0] * x + VP[4] * y + VP[8] * z + VP[12];
  const cy = VP[1] * x + VP[5] * y + VP[9] * z + VP[13];
  const cw = VP[3] * x + VP[7] * y + VP[11] * z + VP[15];
  if (cw <= 0.05) return null;
  return [((cx / cw + 1) / 2) * W, ((1 - cy / cw) / 2) * H, cw];
}

/* textures */
const shot = new Image();
shot.decoding = 'async';
shot.src = new URL('../img/schoolhack/1.webp', import.meta.url).href;
shot.decode?.().then(() => R?.setTexture(0, shot)).catch(() => { shot.onload = () => R?.setTexture(0, shot); });

async function portholeTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d');
  const avatar = new Image(); avatar.src = new URL('../img/ahmad.webp', import.meta.url).href;
  try { await avatar.decode(); } catch {}
  x.fillStyle = '#B9AE9E'; x.fillRect(0, 0, 512, 512);
  x.fillStyle = '#E8551F'; x.beginPath(); x.arc(256, 256, 246, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#F3E6D4';
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; x.beginPath(); x.arc(256 + Math.cos(a) * 226, 256 + Math.sin(a) * 226, 8, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = '#17120F'; x.beginPath(); x.arc(256, 256, 204, 0, Math.PI * 2); x.fill();
  x.save(); x.beginPath(); x.arc(256, 256, 192, 0, Math.PI * 2); x.clip();
  x.fillStyle = '#2A1E18'; x.fillRect(0, 0, 512, 512);
  if (avatar.complete && avatar.naturalWidth) { x.filter = 'grayscale(1) sepia(.45) contrast(1.08) brightness(1.05)'; x.drawImage(avatar, 64, 64, 384, 384); x.filter = 'none'; }
  const g = x.createRadialGradient(256, 256, 120, 256, 256, 196); g.addColorStop(0, 'rgba(255,120,60,0)'); g.addColorStop(1, 'rgba(255,90,38,.28)');
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 14; x.lineCap = 'round';
  x.beginPath(); x.arc(256, 256, 160, Math.PI * 1.08, Math.PI * 1.42); x.stroke();
  x.restore();
  R?.setTexture(1, c);
}
if (R) portholeTexture();

/* DOM handles */
const hero = $('[data-hero]');
const caps = $$('[data-cap]');
const layerEls = $$('[data-layer]');
const gateEls = $$('[data-gate]');
const eraEls = $$('[data-era]');
const railEls = $$('[data-rail]');
const rail = $('.rail');
const worldEls = $$('[data-world]');
const nodeEls = $$('[data-node]');
const infoEls = $$('[data-info]');
const wrailEls = $$('[data-wrail]');
const wrail = $('.wrail');
const readout = $('.readout');
const cta = $('[data-cta]');
const pcard = $('[data-pcard]');
const countEls = $$('[data-count]');
const COUNT = [[0.34, 0.4], [0.4, 0.46], [0.46, 0.52], [0.52, 0.62]];
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const WCOL = infoEls.map((el) => el.style.getPropertyValue('--c').trim() || '#E8B46A');
const WSRC = infoEls.map((el) => (el.dataset.src || '').split(' ').filter(Boolean).map(Number));
const moonWrap = $('.moons');
const moonEls = infoEls.map((el, k) => $$('.info__skills li', el).map((li) => {
  const m = document.createElement('span'); m.className = 'moon'; m.style.setProperty('--c', WCOL[k]);
  m.append(document.createElement('i'), li.textContent); moonWrap.append(m); return m;
}));
view.wcol = WCOL.map(hex); view.src = WSRC; view.moonN = moonEls.map((a) => a.length); view.wts = WSRC.map(() => 0);
const setO = (el, o) => { const v = o < 0.01 ? '0' : o > 0.99 ? '1' : o.toFixed(3); if (el._o !== v) { el.style.opacity = v; el._o = v; el.style.visibility = v === '0' ? 'hidden' : ''; } };
const capOf = (i) => caps.find((c) => c.dataset.cap === String(i));

let tone = '';
function setTone(bg) {
  const l = 0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2];
  const t = l > 0.45 ? 'light' : 'dark';
  if (t !== tone) { tone = t; root.dataset.tone = t; }
}

function updateDOM(st, cam) {
  const { k, q, m } = st;
  const out = 1 - m;

  setO(hero, k === 0 ? 1 - smooth(0.03, 0.12, q) : 0);
  setO(capOf(0), k === 0 ? smooth(0.44, 0.52, q) * (1 - smooth(0.82, 0.92, q)) : 0);
  const labelO = k === 0 ? smooth(0.42, 0.5, q) * (1 - smooth(0.8, 0.88, q)) : 0;
  if (labelO > 0) {
    const pts = S.anchors.layers.map(project);
    const maxX = Math.max(...pts.map((p) => (p ? p[0] : 0)));
    const colX = Math.min(maxX + (view.mobile ? 22 : 56), W - (view.mobile ? 122 : 250));
    layerEls.forEach((el, i) => {
      const p = pts[i]; if (!p) return;
      el.style.setProperty('--lead', `${Math.max(12, colX - p[0]).toFixed(1)}px`);
      el.style.transform = `translate3d(${colX.toFixed(1)}px, ${(p[1] - 9).toFixed(1)}px, 0)`;
    });
  }
  layerEls.forEach((el) => setO(el, labelO));

  const inCorridor = k === 1 || (k === 0 && m > 0.6);
  const z = k === 1 ? S.camZ(q, view) : 7;
  setO(capOf(1), k === 1 ? smooth(-9, -4, z) : k === 0 ? smooth(0.6, 1, m) : 0);
  gateEls.forEach((el, g) => {
    const a = S.anchors.gates[g];
    let o = 0;
    if (inCorridor && a) {
      const p1 = project(a[0]), p2 = project(a[1]);
      const dz = z - a[2];
      if (p1 && p2 && dz > 1.2) {
        const w = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
        const ang = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
        const fs = w * 0.16;
        o = smooth(1.2, 5, dz) * (1 - smooth(48, 70, dz)) * (k === 0 ? smooth(0.7, 1, m) : out);
        const cx = (p1[0] + p2[0]) / 2, cy = (p1[1] + p2[1]) / 2;
        el.style.fontSize = `${Math.max(4, fs).toFixed(1)}px`;
        el.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) rotate(${ang.toFixed(4)}rad) translate(-50%, -52%)`;
      }
    }
    setO(el, o);
  });
  const era = k === 1 ? Math.floor((-8 - z) / 14) : -1;
  const eraOn = k === 1 && era >= 0 && era <= 4 && m < 0.15;
  eraEls.forEach((el, i) => el.classList.toggle('is-on', eraOn && i === era));
  rail.classList.toggle('is-on', k === 1 && m < 0.15);
  railEls.forEach((el, i) => { el.classList.toggle('is-on', i === era); el.classList.toggle('is-past', i < era); });

  const orbitO = k === 3 ? out : k === 2 ? smooth(0.5, 1, m) : 0;
  const fsum = Math.min(1, view.wts.reduce((x, y) => x + y, 0));
  setO(capOf(3), k === 3 ? (1 - smooth(Q0 * 0.6, Q0 * 1.2, q)) * out : k === 2 ? smooth(0.6, 1, m) : 0);
  const chipO = orbitO * (1 - smooth(0.05, 0.5, fsum));
  worldEls.forEach((el, i) => {
    setO(el, chipO);
    if (chipO > 0) {
      const p = project(S.anchors.planets[i]);
      const hw = (el._w ||= el.offsetWidth) / 2 + 8;
      if (p) el.style.transform = `translate3d(${clamp(p[0], hw, W - hw).toFixed(1)}px, ${p[1].toFixed(1)}px, 0) translate(-50%, ${view.mobile ? 18 : 26}px)`;
    }
  });
  moonEls.forEach((arr, w) => {
    const o = orbitO * smooth(0.45, 0.95, view.wts[w]);
    const pc = o > 0 ? project(S.anchors.planets[w]) : null;
    arr.forEach((el, j) => {
      setO(el, o);
      const p = pc && S.anchors.moons[w][j] ? project(S.anchors.moons[w][j]) : null;
      if (!p) return;
      const left = p[0] < pc[0] - 2;
      if (el._l !== left) { el._l = left; el.classList.toggle('is-l', left); }
      const xy = `translate3d(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px, 0)`;
      el.style.transform = view.mobile ? `${xy} translate(-50%, -5px)` : left ? `${xy} translate(calc(-100% + 5px), -50%)` : `${xy} translate(-5px, -50%)`;
    });
  });
  nodeEls.forEach((el, i) => {
    const hw = Math.min(1, view.wts.reduce((x, w, j) => x + (WSRC[j].includes(i) ? w : 0), 0));
    setO(el, orbitO * Math.min(1, 0.75 * (1 - fsum) + hw));
    const hit = hw > 0.5;
    if (el._h !== hit) { el._h = hit; el.classList.toggle('is-hit', hit); }
    if (orbitO > 0) {
      const p = project(S.anchors.nodes[i]);
      if (p) el.style.transform = `translate3d(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px, 0) translate(-50%, 16px)`;
    }
  });
  drawWires(orbitO);
  const railOn = k === 3 && q >= Q0 * 0.8 && m < 0.15;
  if (wrail._on !== railOn) { wrail._on = railOn; wrail.classList.toggle('is-on', railOn); readout.classList.toggle('is-on', railOn); }

  setO(capOf(4), k === 4 ? smooth(0.03, 0.09, q) * (1 - smooth(0.27, 0.32, q)) : 0);
  countEls.forEach((el, i) => {
    const [a, b] = COUNT[i];
    const o = k === 4 ? smooth(a, a + 0.01, q) * (1 - smooth(b - 0.012, b, q)) : 0;
    setO(el, o);
    if (o > 0) el.style.transform = `translateY(-50%) scale(${(1 + 0.3 * (1 - smooth(a, a + 0.035, q))).toFixed(3)})`;
  });
  setO(cta, k === 4 ? smooth(0.74, 0.86, q) : 0);
  const pcO = k === 4 ? smooth(0.72, 0.86, q) : 0;
  setO(pcard, pcO);
  pcard.style.pointerEvents = k === 4 && q > 0.76 ? 'auto' : 'none';
  if (pcO > 0) {
    const p = project(S.anchors.pad);
    if (p) pcard.style.transform = `translate3d(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px, 0) translate(-50%, calc(-100% + ${((1 - pcO) * 46).toFixed(1)}px))`;
  }

  navLinks.forEach((a, i) => a.setAttribute('aria-current', String(i === k)));
}

/* 04 · wires from a world to its skills and to where they were used */
let wireT = 0;
function drawWires(o) {
  const s = wires.width / W;
  wctx.setTransform(1, 0, 0, 1, 0, 0);
  wctx.clearRect(0, 0, wires.width, wires.height);
  if (o <= 0) return;
  wctx.setTransform(s, 0, 0, s, 0, 0);
  view.wts.forEach((w, k) => {
    if (w < 0.02) return;
    const a = project(S.anchors.planets[k]);
    if (!a) return;
    const [r, g, b] = view.wcol[k].map((c) => Math.round(c * 255));
    const al = o * w;
    wctx.setLineDash([]); wctx.lineWidth = 1;
    wctx.strokeStyle = `rgba(${r},${g},${b},${0.28 * al})`;
    S.anchors.moons[k].slice(0, view.moonN[k]).forEach((mp) => {
      const p = project(mp); if (!p) return;
      wctx.beginPath(); wctx.moveTo(a[0], a[1]); wctx.lineTo(p[0], p[1]); wctx.stroke();
    });
    wctx.lineWidth = 1.3; wctx.setLineDash([4, 6]); wctx.lineDashOffset = -wireT * 30;
    WSRC[k].forEach((n) => {
      const p = project(S.anchors.nodes[n]); if (!p) return;
      const mx = (a[0] + p[0]) / 2, my = (a[1] + p[1]) / 2 + Math.abs(a[0] - p[0]) * 0.12 + 24;
      const grad = wctx.createLinearGradient(a[0], a[1], p[0], p[1]);
      grad.addColorStop(0, `rgba(${r},${g},${b},${0.9 * al})`); grad.addColorStop(1, `rgba(255,214,153,${0.6 * al})`);
      wctx.strokeStyle = grad;
      wctx.beginPath(); wctx.moveTo(a[0], a[1]); wctx.quadraticCurveTo(mx, my, p[0], p[1]); wctx.stroke();
    });
  });
}

function setWorld(i) {
  view.active = i;
  worldEls.forEach((el, j) => el.setAttribute('aria-pressed', String(j === i)));
  infoEls.forEach((el, j) => el.classList.toggle('is-on', j === i));
  wrailEls.forEach((el, j) => { el.classList.toggle('is-on', j === i); el.classList.toggle('is-past', j < i); });
}
const worldY = (i) => starts[3] + (Q0 + ((i + 0.5) / worldEls.length) * (1 - Q0)) * own3;
const goWorld = (i) => scrollTo({ top: worldY(i), behavior: reduced ? 'auto' : 'smooth' });
worldEls.forEach((el, i) => el.addEventListener('click', (e) => { e.stopPropagation(); goWorld(i); }));
wrailEls.forEach((el, i) => el.addEventListener('click', (e) => { e.stopPropagation(); goWorld(i); }));

const orbit = $('[data-orbit]');
let drag = null;
orbit.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, a')) return;
  drag = { x: e.clientX, y: e.clientY, d0: view.drag.slice(), id: e.pointerId, moved: false };
});
addEventListener('pointermove', (e) => {
  view.pointer = [(e.clientX / W) * 2 - 1, (e.clientY / H) * 2 - 1];
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.moved && Math.abs(dx) < 6) return;
  if (!drag.moved) { drag.moved = true; orbit.classList.add('is-dragging'); try { orbit.setPointerCapture(e.pointerId); } catch {} }
  view.drag[0] = drag.d0[0] - dx * 0.006;
  if (e.pointerType === 'mouse') view.drag[1] = clamp(drag.d0[1] + dy * 0.004, -0.34, 0.8);
});
const endDrag = () => { drag = null; orbit.classList.remove('is-dragging'); };
addEventListener('pointerup', endDrag);
addEventListener('pointercancel', endDrag);

/* chapter nav */
navLinks.forEach((a, i) => a.addEventListener('click', (e) => {
  e.preventDefault();
  const y = starts[i] + (i === 0 ? 0 : i === 1 ? H * 0.2 : i === 3 ? own3 * Q0 * 0.3 : i === 4 ? (sections[4].offsetHeight - H) * 0.9 : 0);
  scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
}));
$('.bar__logo').addEventListener('click', (e) => { e.preventDefault(); scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); });

/* 03 · project rooms */
const room = $('.room');
const shotEl = $('[data-shot]', room);
const capEl = $('[data-caption]', room);
const dotsEl = $('[data-dots]', room);
const slot = $('[data-info-slot]', room);
let gallery = [], gi = 0, opener = null;
function show(i) {
  if (!gallery.length) return;
  gi = (i + gallery.length) % gallery.length;
  const s = gallery[gi];
  shotEl.src = s.src; shotEl.alt = s.alt; capEl.textContent = s.alt;
  $$('button', dotsEl).forEach((d, j) => d.setAttribute('aria-current', String(j === gi)));
}
$$('.tower').forEach((t) => {
  $('.tower__hit', t).addEventListener('click', () => {
    opener = $('.tower__hit', t);
    const keys = (t.dataset.gallery || '').split(' ').filter(Boolean);
    gallery = keys.flatMap((k) => GALLERIES[k]?.shots || []);
    room.classList.toggle('room--code', !gallery.length);
    slot.innerHTML = $('.tower__info', t).innerHTML;
    const h = $('h3', slot); if (h) h.id = 'room-title';
    dotsEl.innerHTML = '';
    gallery.forEach((s, j) => {
      const d = document.createElement('button'); d.type = 'button'; d.setAttribute('aria-label', `Screen ${j + 1} of ${gallery.length}`);
      d.addEventListener('click', () => show(j)); dotsEl.append(d);
    });
    show(0);
    room.showModal();
    document.body.style.overflow = 'hidden';
  });
});
$('[data-prev]', room).addEventListener('click', () => show(gi - 1));
$('[data-next]', room).addEventListener('click', () => show(gi + 1));
$('[data-close]', room).addEventListener('click', () => room.close());
room.addEventListener('close', () => { document.body.style.overflow = ''; opener?.focus(); });
room.addEventListener('click', (e) => { if (e.target === room || e.target.classList.contains('room__inner')) room.close(); });
room.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') show(gi + 1); if (e.key === 'ArrowLeft') show(gi - 1); });
let sx0 = null;
$('.room__phone', room).addEventListener('touchstart', (e) => { sx0 = e.touches[0].clientX; }, { passive: true });
$('.room__phone', room).addEventListener('touchend', (e) => {
  if (sx0 == null) return; const dx = e.changedTouches[0].clientX - sx0; sx0 = null;
  if (Math.abs(dx) > 40) show(gi + (dx < 0 ? 1 : -1));
});

/* loop */
let last = performance.now(), slow = 0, lastState = null;
const ptr = [0, 0];
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden) return;
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const t = now / 1000;
  wireT = t;
  const k0 = 1 - Math.exp(-dt * 4);
  ptr[0] += (view.pointer[0] - ptr[0]) * k0; ptr[1] += (view.pointer[1] - ptr[1]) * k0;
  const st = locate(scrollY);
  const lift = Math.max(0, scrollY - pinEnd);
  if (lift !== frame.lift) { frame.lift = lift; const tr = lift ? `translate3d(0, ${-lift}px, 0)` : ''; canvas.style.transform = tr; wires.style.transform = tr; }

  const NWd = worldEls.length;
  const want = st.k === 3 && st.q >= Q0 ? Math.min(NWd - 1, Math.floor(((st.q - Q0) / (1 - Q0)) * NWd)) : -1;
  if (want !== view.active) setWorld(want);
  const kw = reduced ? 1 : 1 - Math.exp(-dt * 4.5);
  let fs = 0;
  view.wts.forEach((w, i) => { const nw = w + ((i === want ? 1 : 0) - w) * kw; view.wts[i] = nw < 1e-4 ? 0 : nw; fs += view.wts[i]; });
  view.ot += dt * (1 - 0.85 * Math.min(1, fs));

  const v = { ...view, pointer: ptr };
  const f = S.frame(st.k, st.q, st.m, t, v);
  const cam = f.cam;
  perspective(Pm, (cam.fov * Math.PI) / 180, W / H, 0.1, 260);
  lookAt(Vm, cam.eye, cam.target, cam.up);
  multiply(VP, Pm, Vm);
  const g = project(f.glow);
  const th = { ...f.theme, glowPos: g ? [g[0] / W, 1 - g[1] / H] : [0.5, 0.5] };
  if (reduced && lastState && lastState.k !== st.k) { canvas.style.opacity = '0'; setTimeout(() => { canvas.style.opacity = '1'; }, 60); }
  lastState = st;
  if (dt > 0.034) slow++; else slow = Math.max(0, slow - 1);
  if (slow > 40 && dpr > 0.75) { dpr = Math.max(0.75, dpr * 0.8); slow = 0; R.resize(W, H, dpr); }
  R.draw(S.out, VP, cam.eye, th);
  setTone(th.bg);
  updateDOM(st, cam);
}

if (R) {
  measure();
  addEventListener('resize', measure);
  new ResizeObserver(measure).observe(document.body);
  requestAnimationFrame(frame);
}

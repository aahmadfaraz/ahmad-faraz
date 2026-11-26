import { env, clamp } from '../core/env.js';
import { Spring } from '../core/spring.js';
import { onFrame } from '../core/ticker.js';

function inView(el, margin = '120px') {
  const state = { on: false };
  new IntersectionObserver(([e]) => { state.on = e.isIntersecting; }, { rootMargin: margin }).observe(el);
  return state;
}

/* "slightly less": every letter is a damped spring you can poke */
function initJelly(el) {
  const text = el.textContent;
  el.setAttribute('aria-label', text);
  el.textContent = '';
  const letters = [];
  for (const ch of text) {
    const s = document.createElement('span');
    s.setAttribute('aria-hidden', 'true');
    if (ch === ' ') { s.className = 'sp'; el.appendChild(s); continue; }
    s.className = 'ch';
    s.textContent = ch;
    el.appendChild(s);
    letters.push({ el: s, rot: new Spring(0, { stiffness: 260, damping: 7 }), y: new Spring(0, { stiffness: 220, damping: 8 }), sy: new Spring(1, { stiffness: 300, damping: 9 }) });
  }
  const vis = inView(el);
  let px = -1e4; let py = -1e4; let pvx = 0;
  const poke = (e) => {
    const nx = e.clientX; const ny = e.clientY;
    pvx = nx - px; px = nx; py = ny;
    for (const l of letters) {
      const b = l.el.getBoundingClientRect();
      const cx = b.left + b.width / 2; const cy = b.top + b.height / 2;
      const d = Math.hypot(cx - px, cy - py);
      const r = b.height * 0.9;
      if (d < r) {
        const f = 1 - d / r;
        l.rot.velocity += clamp(pvx, -40, 40) * f * 9;
        l.y.velocity += (cy > py ? 1 : -1) * f * 260;
        l.sy.velocity -= f * 6;
      }
    }
  };
  el.closest('.jelly-title').addEventListener('pointermove', poke, { passive: true });
  el.addEventListener('pointerdown', (e) => {
    px = e.clientX; py = e.clientY; pvx = 18;
    letters.forEach((l, i) => { l.y.velocity -= 320 + i * 8; l.rot.velocity += (i % 2 ? 1 : -1) * 120; });
  });
  let idleT = 0;
  onFrame((dt) => {
    if (!vis.on) return;
    idleT += dt;
    if (!env.reduced && idleT > 6) {
      idleT = 0;
      letters.forEach((l, i) => setTimeout(() => { l.y.velocity -= 140; }, i * 45));
    }
    for (const l of letters) {
      l.rot.step(dt); l.y.step(dt); l.sy.step(dt);
      l.el.style.transform = `translateY(${l.y.value.toFixed(2)}px) rotate(${l.rot.value.toFixed(2)}deg) scaleY(${l.sy.value.toFixed(3)})`;
    }
  });
}

function initRigid(el) {
  const push = () => {
    el.classList.remove('is-pushed');
    void el.offsetWidth;
    el.classList.add('is-pushed');
  };
  el.addEventListener('pointerdown', push);
  el.addEventListener('pointerenter', push);
}

/* Instrument 01: |x|^n + |y|^n = 1 */
function sePath(n, R = 110) {
  let d = '';
  for (let i = 0; i <= 160; i++) {
    const t = (i / 160) * Math.PI * 2;
    const c = Math.cos(t); const s = Math.sin(t);
    const x = R * Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
    const y = R * Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
    d += `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  return `${d}Z`;
}

function initSuperellipse(fig) {
  const shape = fig.querySelector('.se__shape');
  const ghost = fig.querySelector('.se__ghost');
  const handle = fig.querySelector('.se__handle');
  const out = fig.querySelector('[data-se-n]');
  const label = fig.querySelector('[data-se-label]');
  const input = fig.querySelector('[data-se-input]');
  const svg = fig.querySelector('.se__svg');
  const n = new Spring(2, { stiffness: 120, damping: 16 });
  ghost.setAttribute('d', sePath(2));
  const labels = [[2.6, 'an idea'], [3.6, 'taking shape'], [4.4, 'almost an app'], [6.2, 'an app icon'], [99, 'a box: too rigid']];
  let lastLabel = '';
  const render = (v) => {
    shape.setAttribute('d', sePath(v));
    const hx = 110 * Math.pow(0.5, 1 / v);
    handle.setAttribute('cx', hx.toFixed(2));
    handle.setAttribute('cy', (-hx).toFixed(2));
    out.textContent = v.toFixed(2);
    const l = labels.find(([max]) => v < max)[1];
    if (l !== lastLabel) { label.textContent = l; lastLabel = l; }
    shape.classList.toggle('is-product', v >= 4.4 && v < 6.2);
  };
  render(2);
  input.addEventListener('input', () => { n.target = parseFloat(input.value); });
  let drag = null;
  svg.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, v: n.target }; svg.setPointerCapture(e.pointerId); });
  svg.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const v = clamp(drag.v + (e.clientX - drag.x) / 50, 2, 8);
    n.target = v; input.value = v;
  });
  const end = () => { drag = null; };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
  const vis = inView(fig);
  let shown = 2;
  onFrame((dt) => {
    if (!vis.on) return;
    n.step(dt);
    if (Math.abs(n.value - shown) > 0.002) { shown = n.value; render(clamp(shown, 1.6, 9)); }
  });
}

/* Instrument 02: a tangle drawn by epicycles; the dial low-passes it */
function initFourier(fig) {
  const canvas = fig.querySelector('canvas');
  const input = fig.querySelector('[data-fourier-input]');
  const out = fig.querySelector('[data-fourier-n]');
  const ctx = canvas.getContext('2d');
  const N = 256;
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const pts = [];
  const noise = Array.from({ length: 16 }, (_, i) => ({ k: 4 + Math.floor(rnd() * 34), a: (0.03 + rnd() * 0.09) / (1 + i * 0.1), p: rnd() * 6.28 }));
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    const c = Math.cos(t); const s = Math.sin(t);
    let x = Math.sign(c) * Math.pow(Math.abs(c), 2 / 4.6);
    let y = Math.sign(s) * Math.pow(Math.abs(s), 2 / 4.6);
    let rr = 1;
    for (const nz of noise) rr += nz.a * Math.sin(nz.k * t + nz.p);
    x *= rr; y *= rr;
    x += 0.09 * Math.sin(17 * t + 1) + 0.05 * Math.cos(29 * t);
    y += 0.09 * Math.cos(13 * t + 2) + 0.05 * Math.sin(23 * t);
    pts.push([x, y]);
  }
  const coef = [];
  for (let k = -N / 2; k < N / 2; k++) {
    let re = 0; let im = 0;
    for (let n = 0; n < N; n++) {
      const a = (-2 * Math.PI * k * n) / N;
      const [x, y] = pts[n];
      re += x * Math.cos(a) - y * Math.sin(a);
      im += x * Math.sin(a) + y * Math.cos(a);
    }
    coef.push({ k, re: re / N, im: im / N, amp: Math.hypot(re, im) / N, ph: Math.atan2(im, re) });
  }
  const byFreq = coef.slice().sort((a, b) => Math.abs(a.k) - Math.abs(b.k) || b.k - a.k);
  const MAXK = 96;
  let keep = MAXK; let path = []; let active = [];
  const rebuildPath = () => {
    active = byFreq.slice(0, keep).sort((a, b) => b.amp - a.amp);
    path = [];
    for (let i = 0; i <= 200; i++) {
      const t = (i / 200) * Math.PI * 2;
      let x = 0; let y = 0;
      for (const c of active) { x += c.amp * Math.cos(c.k * t + c.ph); y += c.amp * Math.sin(c.k * t + c.ph); }
      path.push([x, y]);
    }
    out.textContent = keep;
  };
  rebuildPath();
  const target = new Spring(MAXK, { stiffness: 60, damping: 14 });
  input.addEventListener('input', () => {
    const v = parseFloat(input.value);
    target.target = Math.round(MAXK - Math.pow(v, 0.55) * (MAXK - 4));
  });
  let W = 0; let dpr = 1;
  const size = () => {
    dpr = env.dpr;
    W = canvas.getBoundingClientRect().width;
    canvas.width = canvas.height = Math.round(W * dpr);
  };
  size();
  window.addEventListener('resize', size);
  const vis = inView(fig);
  let time = 0;
  const trail = [];
  onFrame((dt) => {
    if (!vis.on || !W) return;
    target.step(dt);
    const k = clamp(Math.round(target.value), 4, MAXK);
    if (k !== keep) { keep = k; rebuildPath(); trail.length = 0; }
    time += dt * (env.reduced ? 0 : 0.22);
    const S = W * 0.3; const cx = W / 2; const cy = W / 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, W);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(20,20,19,.88)';
    ctx.beginPath();
    path.forEach(([x, y], i) => (i ? ctx.lineTo(cx + x * S, cy + y * S) : ctx.moveTo(cx + x * S, cy + y * S)));
    ctx.closePath();
    ctx.stroke();
    const t = time % (Math.PI * 2);
    let x = cx; let y = cy;
    ctx.lineWidth = 0.8;
    const show = Math.min(active.length, 40);
    for (let i = 0; i < show; i++) {
      const c = active[i];
      const r = c.amp * S;
      if (r > 0.6) {
        ctx.strokeStyle = 'rgba(20,20,19,.16)';
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
      }
      const nx = x + r * Math.cos(c.k * t + c.ph);
      const ny = y + r * Math.sin(c.k * t + c.ph);
      ctx.strokeStyle = 'rgba(20,20,19,.45)';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(nx, ny); ctx.stroke();
      x = nx; y = ny;
    }
    for (let i = show; i < active.length; i++) {
      const c = active[i];
      x += c.amp * S * Math.cos(c.k * t + c.ph);
      y += c.amp * S * Math.sin(c.k * t + c.ph);
    }
    trail.push([x, y]);
    if (trail.length > 70) trail.shift();
    ctx.strokeStyle = '#FF4F1F';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    trail.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)));
    ctx.stroke();
    ctx.fillStyle = '#FF4F1F';
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
  });
}

/* Instrument 03: scratch the fog off the fourth box */
function initUnknowns(fig) {
  const canvas = fig.querySelector('.unknowns__fog');
  const ctx = canvas.getContext('2d');
  let W = 0; let H = 0; let dpr = 1; let cleared = false;
  const paint = () => {
    const b = canvas.getBoundingClientRect();
    W = b.width; H = b.height; dpr = env.dpr;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#2A2925';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = `rgba(237,234,227,${Math.random() * 0.06})`;
      ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    }
    ctx.fillStyle = 'rgba(237,234,227,.82)';
    ctx.font = '400 clamp(15px, 1.6vw, 19px) "Instrument Serif", serif';
    ctx.font = `400 ${Math.max(15, Math.min(19, W * 0.085))}px "Instrument Serif", serif`;
    ctx.fillText("Things I didn't know", 18, H - 40);
    ctx.fillText("I didn't know", 18, H - 18);
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(237,234,227,.5)';
    ctx.fillText('SCRATCH HERE', 18, 26);
  };
  const ro = new ResizeObserver(() => { if (!cleared) paint(); });
  ro.observe(canvas);
  let down = false; let last = null; let strokes = 0;
  const scratch = (e) => {
    const b = canvas.getBoundingClientRect();
    const x = e.clientX - b.left; const y = e.clientY - b.top;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(34, W * 0.2);
    ctx.beginPath();
    ctx.moveTo(last ? last.x : x, last ? last.y : y);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    last = { x, y };
    if (++strokes % 12 === 0) checkClear();
  };
  const checkClear = () => {
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let clear = 0; let total = 0;
    for (let i = 3; i < data.length; i += 64) { total++; if (data[i] < 40) clear++; }
    if (clear / total > 0.45) { cleared = true; canvas.classList.add('is-clear'); }
  };
  canvas.addEventListener('pointerdown', (e) => { down = true; last = null; canvas.setPointerCapture(e.pointerId); scratch(e); });
  canvas.addEventListener('pointermove', (e) => { if (down || e.pointerType === 'mouse') scratch(e); });
  canvas.addEventListener('pointerup', () => { down = false; last = null; });
  canvas.addEventListener('pointerleave', () => { last = null; });
  canvas.addEventListener('pointercancel', () => { down = false; last = null; });
}

export function initThink(section) {
  const jelly = section.querySelector('[data-jelly]');
  if (jelly && !env.reduced) initJelly(jelly);
  const rigid = section.querySelector('[data-rigid]');
  if (rigid) initRigid(rigid);
  const se = section.querySelector('[data-superellipse]');
  if (se) initSuperellipse(se);
  const fo = section.querySelector('[data-fourier]');
  if (fo) initFourier(fo);
  const un = section.querySelector('[data-unknowns]');
  if (un) initUnknowns(un);
}

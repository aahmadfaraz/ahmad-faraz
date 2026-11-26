import { env, clamp, rubberband } from '../core/env.js';
import { Spring, Spring2 } from '../core/spring.js';
import { onFrame } from '../core/ticker.js';
import { discover } from '../core/memory.js';

const NS = 'http://www.w3.org/2000/svg';

/* Skills wired to where they were used; places pull their skills toward them */
export function initReceipts(section) {
  const root = section.querySelector('[data-receipts]');
  const svg = root.querySelector('.receipts__wires');
  const readout = root.querySelector('[data-readout]');
  const sources = new Map([...root.querySelectorAll('[data-source]')].map((b) => [b.dataset.source, b]));
  const skills = [...root.querySelectorAll('[data-skill]')].map((b) => ({ el: b, src: b.dataset.src.split(' '), sp: new Spring2(0, 0, { stiffness: 140, damping: 15 }) }));
  const names = Object.fromEntries([...sources].map(([k, b]) => [k, b.lastChild.textContent.trim()]));
  let active = null; let locked = null; let wires = []; let moving = 0;

  const clear = () => {
    svg.replaceChildren();
    wires = [];
    sources.forEach((b) => b.classList.remove('is-lit', 'is-dim'));
    skills.forEach((s) => { s.el.classList.remove('is-lit', 'is-dim'); s.sp.to(0, 0); });
    readout.textContent = 'Pick a skill to see its receipts.';
  };

  const wire = (a, b) => {
    const p = document.createElementNS(NS, 'path');
    svg.appendChild(p);
    const dot = document.createElementNS(NS, 'circle');
    dot.setAttribute('r', '2.5');
    svg.appendChild(dot);
    const w = { p, dot, a, b, len: 0 };
    wires.push(w);
    return w;
  };

  const anchor = (el, side) => {
    const r = el.getBoundingClientRect(); const o = root.getBoundingClientRect();
    return { x: r.left - o.left + r.width / 2, y: side === 'top' ? r.top - o.top : r.bottom - o.top };
  };

  const drawWires = (first) => {
    for (const w of wires) {
      const isSrcA = w.a.hasAttribute('data-source');
      const A = anchor(w.a, isSrcA ? 'top' : 'bottom');
      const B = anchor(w.b, isSrcA ? 'bottom' : 'top');
      const dy = (B.y - A.y) * 0.5;
      w.p.setAttribute('d', `M${A.x.toFixed(1)} ${A.y.toFixed(1)}C${A.x.toFixed(1)} ${(A.y + dy).toFixed(1)} ${B.x.toFixed(1)} ${(B.y - dy).toFixed(1)} ${B.x.toFixed(1)} ${B.y.toFixed(1)}`);
      w.dot.setAttribute('cx', B.x.toFixed(1)); w.dot.setAttribute('cy', B.y.toFixed(1));
      if (first) {
        w.len = w.p.getTotalLength();
        w.p.style.strokeDasharray = `${w.len}`;
        w.p.style.strokeDashoffset = env.reduced ? '0' : `${w.len}`;
        if (!env.reduced) {
          w.p.getBoundingClientRect();
          w.p.style.transition = `stroke-dashoffset ${0.7 * env.timeDilation}s cubic-bezier(.16,1,.3,1)`;
          w.p.style.strokeDashoffset = '0';
        }
      }
    }
  };

  const pickSkill = (s) => {
    clear();
    active = { type: 'skill', s };
    s.el.classList.add('is-lit');
    skills.forEach((o) => { if (o !== s) o.el.classList.add('is-dim'); });
    sources.forEach((b, k) => b.classList.add(s.src.includes(k) ? 'is-lit' : 'is-dim'));
    s.src.forEach((k) => wire(s.el, sources.get(k)));
    drawWires(true);
    readout.innerHTML = `<b>${s.el.textContent}</b>, used at: ${s.src.map((k) => names[k]).join(', ')}.`;
  };

  const pickSource = (k) => {
    clear();
    const b = sources.get(k);
    active = { type: 'source', k };
    b.classList.add('is-lit');
    sources.forEach((o, kk) => { if (kk !== k) o.classList.add('is-dim'); });
    const sb = b.getBoundingClientRect();
    const used = skills.filter((s) => s.src.includes(k));
    skills.forEach((s) => {
      if (!s.src.includes(k)) { s.el.classList.add('is-dim'); return; }
      s.el.classList.add('is-lit');
      const r = s.el.getBoundingClientRect();
      const dx = sb.left + sb.width / 2 - (r.left + r.width / 2);
      const dy = sb.top - r.bottom;
      if (!env.reduced) s.sp.to(clamp(dx * 0.035, -18, 18), clamp(dy * 0.05, 0, 22));
      wire(b, s.el);
    });
    drawWires(true);
    moving = 1.4;
    readout.innerHTML = `<b>${names[k]}</b>: ${used.map((s) => s.el.textContent).join(' · ')}.`;
  };

  skills.forEach((s) => {
    s.el.addEventListener('pointerenter', (e) => { if (!locked && e.pointerType === 'mouse') pickSkill(s); });
    s.el.addEventListener('focus', () => { if (!locked) pickSkill(s); });
    s.el.addEventListener('click', () => {
      if (locked === s.el) { locked = null; clear(); return; }
      locked = s.el; pickSkill(s);
    });
  });
  sources.forEach((b, k) => {
    b.addEventListener('pointerenter', (e) => { if (!locked && e.pointerType === 'mouse') pickSource(k); });
    b.addEventListener('focus', () => { if (!locked) pickSource(k); });
    b.addEventListener('click', () => {
      if (locked === b) { locked = null; clear(); return; }
      locked = b; pickSource(k);
    });
  });
  root.addEventListener('pointerleave', (e) => { if (!locked && e.pointerType === 'mouse') { active = null; clear(); moving = 1; } });

  let vis = false;
  new IntersectionObserver(([e]) => { vis = e.isIntersecting; }, { rootMargin: '80px' }).observe(root);
  onFrame((dt) => {
    if (!vis) return;
    let any = false;
    for (const s of skills) {
      if (s.sp.settled && !s.el.style.transform) continue;
      s.sp.step(dt);
      if (!s.sp.settled) any = true;
      const x = s.sp.x.value; const y = s.sp.y.value;
      s.el.style.transform = Math.abs(x) + Math.abs(y) < 0.05 ? '' : `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
    }
    if (any || moving > 0) { moving = Math.max(0, moving - dt); if (wires.length) drawWires(false); }
  });
  window.addEventListener('resize', () => { if (wires.length) drawWires(false); });
}

/* Highlights: numbers made of rubber. iOS rubber-band formula + an underdamped spring */
export function initElastic(section) {
  const readout = section.querySelector('[data-spring-readout]');
  section.querySelectorAll('[data-elastic]').forEach((el) => {
    const span = el.firstElementChild;
    const w = new Spring(40, { stiffness: 180, damping: 12 });
    const g = new Spring(800, { stiffness: 180, damping: 12 });
    const sx = new Spring(1, { stiffness: 180, damping: 12 });
    let drag = null; let awake = false; let vis = false;
    new IntersectionObserver(([e]) => { vis = e.isIntersecting; }, { rootMargin: '60px' }).observe(el);
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY };
      el.classList.add('is-grab');
      readout.classList.add('is-on');
      awake = true;
    });
    el.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x; const dy = e.clientY - drag.y;
      const nw = 40 + dx * 0.32;
      w.target = clamp(nw, 25, 151);
      w.value = w.target;
      const over = nw > 151 ? nw - 151 : nw < 25 ? nw - 25 : 0;
      sx.value = sx.target = 1 + rubberband(over / 120, 1.2);
      g.value = g.target = clamp(800 - dy * 3, 100, 1000);
      if (Math.abs(dx) > window.innerWidth * 0.55) {
        if (discover('stretch')) el.animate?.([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }], { duration: 260 });
      }
    });
    const release = () => {
      if (!drag) return;
      drag = null;
      el.classList.remove('is-grab');
      w.target = 40; g.target = 800; sx.target = 1;
      setTimeout(() => readout.classList.remove('is-on'), 1400);
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        w.velocity += e.key === 'ArrowRight' ? 900 : -600;
        awake = true;
        e.preventDefault();
      }
    });
    onFrame((dt) => {
      if (!vis || !awake) return;
      if (!drag) { w.step(dt); g.step(dt); sx.step(dt); }
      el.style.setProperty('--w', clamp(w.value, 25, 151).toFixed(1));
      el.style.setProperty('--g', clamp(g.value, 100, 1000).toFixed(0));
      span.style.setProperty('--sx', Math.max(0.6, sx.value + Math.max(0, w.value - 151) / 300 + Math.min(0, w.value - 25) / 300).toFixed(3));
      if (!drag && w.settled && g.settled && sx.settled) awake = false;
    });
  });
}

/* Contact: a home-screen icon with a long-press quick-actions menu */
export function initShip(section) {
  const icon = section.querySelector('[data-appicon]');
  const menu = section.querySelector('#quick');
  const shape = icon.querySelector('.appicon__shape');
  let timer = 0; let longFired = false;

  const iconClip = () => {
    const n = env.platform === 'android' ? 2 : 4.6;
    let pts = '';
    for (let i = 0; i < 64; i++) {
      const t = (i / 64) * Math.PI * 2;
      const c = Math.cos(t); const s = Math.sin(t);
      const x = 50 + 50 * Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
      const y = 50 + 50 * Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
      pts += `${i ? ',' : ''}${x.toFixed(2)}% ${y.toFixed(2)}%`;
    }
    shape.style.setProperty('--icon-clip', `polygon(${pts})`);
    shape.style.borderRadius = '0';
  };
  iconClip();
  window.addEventListener('platform:change', iconClip);

  const open = (viaLong) => {
    menu.hidden = false;
    icon.setAttribute('aria-expanded', 'true');
    if (viaLong) { icon.classList.add('is-jiggle'); setTimeout(() => icon.classList.remove('is-jiggle'), 900); }
    menu.querySelector('[role="menuitem"]').focus({ preventScroll: true });
  };
  const close = (refocus = true) => {
    if (menu.hidden) return;
    menu.hidden = true;
    icon.setAttribute('aria-expanded', 'false');
    if (refocus) icon.focus({ preventScroll: true });
  };
  icon.addEventListener('pointerdown', () => {
    longFired = false;
    icon.classList.add('is-pressing');
    timer = setTimeout(() => {
      longFired = true;
      icon.classList.remove('is-pressing');
      try { navigator.vibrate?.(12); } catch { /* not supported */ }
      open(true);
    }, 460);
  });
  const cancel = () => { clearTimeout(timer); icon.classList.remove('is-pressing'); };
  icon.addEventListener('pointerup', cancel);
  icon.addEventListener('pointerleave', cancel);
  icon.addEventListener('pointercancel', cancel);
  icon.addEventListener('contextmenu', (e) => e.preventDefault());
  icon.addEventListener('click', () => {
    if (longFired) { longFired = false; return; }
    menu.hidden ? open(false) : close();
  });
  icon.addEventListener('pointermove', (e) => {
    const b = icon.getBoundingClientRect();
    icon.style.setProperty('--hx', `${((e.clientX - b.left) / b.width) * 100}%`);
    shape.style.setProperty('--hx', `${((e.clientX - b.left) / b.width) * 100}%`);
    shape.style.setProperty('--hy', `${((e.clientY - b.top) / b.height) * 100}%`);
  });
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target) && !icon.contains(e.target)) close(false); });
  menu.addEventListener('keydown', (e) => {
    const items = [...menu.querySelectorAll('[role="menuitem"]')];
    const i = items.indexOf(document.activeElement);
    if (e.key === 'Escape') { close(); e.preventDefault(); }
    if (e.key === 'ArrowDown') { items[(i + 1) % items.length].focus(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { items[(i - 1 + items.length) % items.length].focus(); e.preventDefault(); }
  });
  section.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copy);
      b.textContent = 'Copied to clipboard';
    } catch {
      b.textContent = b.dataset.copy;
    }
    setTimeout(() => { b.textContent = 'Copy email address'; }, 2000);
  }));
}

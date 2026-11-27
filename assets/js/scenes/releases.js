import { env, clamp, easeInOut, pageTop } from '../core/env.js';
import { onFrame } from '../core/ticker.js';

function roundedRect(x, y, w, h, r) {
  const k = r * 0.45;
  return `M${x + r} ${y}H${x + w - r}C${x + w - k} ${y} ${x + w} ${y + k} ${x + w} ${y + r}`
    + `V${y + h - r}C${x + w} ${y + h - k} ${x + w - k} ${y + h} ${x + w - r} ${y + h}`
    + `H${x + r}C${x + k} ${y + h} ${x} ${y + h - k} ${x} ${y + h - r}`
    + `V${y + r}C${x} ${y + k} ${x + k} ${y} ${x + r} ${y}Z`;
}

export function initReleases(section, { onTheme } = {}) {
  const stage = section.querySelector('[data-releases]');
  const frames = [...stage.querySelectorAll('.frame')];
  const N = frames.length;
  const S = N - 1;
  section.style.setProperty('--frames', N);

  const bgs = frames.map((f) => {
    const bg = document.createElement('div');
    bg.className = 'frame__bg';
    f.prepend(bg);
    return bg;
  });

  const sheet = section.querySelector('[data-sheet]');
  let lastFocus = null;
  const openSheet = (frame) => {
    sheet.querySelector('[data-sheet-v]').textContent = `${frame.querySelector('.frame__v')?.childNodes[0]?.textContent || ''} · ${frame.querySelector('.frame__date')?.textContent || ''}`;
    sheet.querySelector('[data-sheet-title]').textContent = frame.querySelector('.frame__co')?.textContent || '';
    sheet.querySelector('[data-sheet-notes]').innerHTML = [...frame.querySelectorAll('.frame__notes li')].map((li) => `<li>${li.innerHTML}</li>`).join('');
    lastFocus = document.activeElement;
    sheet.hidden = false;
    sheet.querySelector('.sheet__panel .chip').focus();
  };
  const closeSheet = () => { sheet.hidden = true; lastFocus?.focus?.(); };
  sheet.querySelectorAll('[data-sheet-close]').forEach((b) => b.addEventListener('click', closeSheet));
  sheet.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

  frames.forEach((f) => {
    const notes = f.querySelectorAll('.frame__notes li');
    if (notes.length > 2) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip chip--tiny frame__more';
      b.textContent = `All release notes (${notes.length})`;
      b.addEventListener('click', () => openSheet(f));
      f.querySelector('.frame__body').appendChild(b);
    }
  });

  let W = 0; let H = 0; let K = 4.2; let HR = 0; let top = 0; let range = 1;
  let lastQ = -1; let theme = 'light';

  function layout() {
    W = stage.clientWidth; H = stage.clientHeight;
    const mobile = W < 760;
    K = mobile ? 5 : 4.2;
    const hw = W / K; const hh = H / K;
    const hx = mobile ? (W - hw) / 2 : W * 0.6;
    const hy = mobile ? H * 0.62 : H * 0.42;
    const C = { x: hx / (1 - 1 / K), y: hy / (1 - 1 / K) };
    const hr = Math.min(hw, hh) * 0.17;
    HR = hr;
    section.style.setProperty('--k', K);
    const outer = `M0 0H${W}V${H}H0Z`;
    const inner = roundedRect(hx, hy, hw, hh, hr);
    frames.forEach((f, i) => {
      f.style.setProperty('--cx', `${C.x}px`);
      f.style.setProperty('--cy', `${C.y}px`);
      f.style.setProperty('--hx', `${hx}px`);
      f.style.setProperty('--hy', `${hy}px`);
      f.style.setProperty('--hw', `${hw}px`);
      f.style.setProperty('--hh', `${hh}px`);
      f.style.setProperty('--hr', `${hr}px`);
      bgs[i].style.clipPath = i < N - 1 ? `path(evenodd, "${outer} ${inner}")` : 'none';
    });
    top = pageTop(section);
    range = Math.max(1, section.offsetHeight - window.innerHeight);
    lastQ = -1;
  }

  frames.forEach((f, i) => {
    const hole = f.querySelector('.frame__hole');
    if (!hole) return;
    hole.addEventListener('click', () => {
      const y = top + ((i + 1) / S) * range + 2;
      window.scrollTo({ top: y, behavior: env.reduced ? 'auto' : 'smooth' });
    });
  });

  const ro = new ResizeObserver(layout);
  ro.observe(stage);
  window.addEventListener('load', layout);
  layout();

  onFrame(() => {
    if (env.reduced) return;
    const p = clamp((env.scrollY - top) / range);
    const u = p * S;
    const i = Math.min(Math.floor(u), S);
    const f = u - i;
    const plateau = 0.2;
    const g = clamp((f - plateau) / (1 - 2 * plateau));
    const q = i >= S ? S : i + easeInOut(g);
    if (Math.abs(q - lastQ) < 1e-4) return;
    lastQ = q;
    const active = Math.abs(q - Math.round(q)) < 0.22 ? Math.round(q) : -1;
    frames.forEach((fr, j) => {
      const d = q - j;
      const hidden = d >= 0.999 || d < -3.4;
      fr.style.visibility = hidden ? 'hidden' : 'visible';
      if (!hidden) {
        const sink = clamp(-d);
        fr.style.transform = `scale(${Math.pow(K, d).toFixed(5)})`;
        fr.style.clipPath = sink > 0 ? `inset(0 round ${(HR * K * sink).toFixed(2)}px)` : 'none';
        fr.style.setProperty('--sink', sink.toFixed(3));
      }
      fr.classList.toggle('is-active', j === active);
    });
    const t = frames[Math.min(S, Math.round(q))].dataset.theme || 'dark';
    if (t !== theme) { theme = t; onTheme?.(t); }
  });

  return {
    measure: layout,
    theme: () => theme,
  };
}

import { env, emit } from '../core/env.js';
import { onFrame, frameStats } from '../core/ticker.js';
import { discover, toast } from '../core/memory.js';

const root = document.documentElement;

/* debugPaintSizeEnabled: layout bounds + padding, labelled with the widget each element would be */
function widgetName(el, cs) {
  const tag = el.tagName.toLowerCase();
  if (el.dataset.w) return el.dataset.w;
  if (tag === 'canvas' || tag === 'svg') return 'CustomPaint';
  if (tag === 'img') return 'Image.network';
  if (tag === 'button') return el.closest('.chip') || el.classList.contains('chip') ? 'OutlinedButton' : 'GestureDetector';
  if (tag === 'a') return 'InkWell';
  if (tag === 'input') return el.type === 'range' ? 'Slider' : 'TextField';
  if (tag === 'ul' || tag === 'ol') return 'ListView';
  if (tag === 'li') return 'ListTile';
  if (tag === 'pre' || tag === 'code') return 'SelectableText';
  if (/^h[1-6]$/.test(tag) || tag === 'p' || tag === 'figcaption' || tag === 'blockquote' || tag === 'dd' || tag === 'dt') return el.children.length ? 'RichText' : 'Text';
  if (cs.position === 'sticky') return 'SliverPersistentHeader';
  if (cs.position === 'fixed') return 'Overlay';
  if (cs.position === 'absolute') return 'Positioned';
  if (cs.display.includes('grid')) return 'GridView';
  if (cs.display.includes('flex')) return cs.flexDirection.startsWith('column') ? 'Column' : (cs.flexWrap === 'wrap' ? 'Wrap' : 'Row');
  if (tag === 'span' || tag === 'em' || tag === 'b' || tag === 'small') return 'TextSpan';
  return 'Container';
}

function initPaint() {
  const canvas = document.querySelector('.paint');
  const ctx = canvas.getContext('2d');
  const btn = document.querySelector('[data-toggle-paint]');
  let on = false; let nodes = [];
  const collect = () => {
    nodes = [];
    const all = document.querySelectorAll('body *:not(script):not(style):not(svg *):not(.paint):not(.cursor):not(.cursor *):not(br):not(defs):not(symbol):not(use)');
    for (const el of all) {
      if (nodes.length > 1400) break;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      nodes.push({ el, name: widgetName(el, cs), pad: [parseFloat(cs.paddingTop), parseFloat(cs.paddingRight), parseFloat(cs.paddingBottom), parseFloat(cs.paddingLeft)] });
    }
  };
  const toggle = (v = !on) => {
    on = v;
    root.classList.toggle('debug-paint', on);
    btn?.setAttribute('aria-pressed', String(on));
    if (on) {
      collect();
      discover('paint');
      toast('debugPaintSizeEnabled = <b>true</b>');
    } else toast('debugPaintSizeEnabled = false');
  };
  btn?.addEventListener('click', () => toggle());
  let refresh = 0;
  onFrame((dt) => {
    if (!on) return;
    refresh += dt;
    if (refresh > 1.5) { refresh = 0; collect(); }
    const W = window.innerWidth; const H = window.innerHeight; const dpr = env.dpr;
    if (canvas.width !== Math.round(W * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.font = '500 9px "JetBrains Mono", monospace';
    ctx.lineWidth = 1;
    let shown = 0;
    for (const n of nodes) {
      const r = n.el.getBoundingClientRect();
      if (r.width < 6 || r.height < 6 || r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) continue;
      shown++;
      const [pt, pr, pb, pl] = n.pad;
      if (pt + pr + pb + pl > 0 && r.width > 30) {
        ctx.fillStyle = 'rgba(80,160,255,.13)';
        ctx.fillRect(r.left, r.top, r.width, pt);
        ctx.fillRect(r.left, r.bottom - pb, r.width, pb);
        ctx.fillRect(r.left, r.top + pt, pl, r.height - pt - pb);
        ctx.fillRect(r.right - pr, r.top + pt, pr, r.height - pt - pb);
      }
      ctx.strokeStyle = 'rgba(0,180,200,.85)';
      ctx.strokeRect(Math.round(r.left) + 0.5, Math.round(r.top) + 0.5, Math.round(r.width) - 1, Math.round(r.height) - 1);
      if (r.width > 64 && r.height > 14) {
        const label = n.name;
        const tw = ctx.measureText(label).width + 6;
        ctx.fillStyle = 'rgba(0,150,170,.92)';
        ctx.fillRect(r.left, r.top, tw, 12);
        ctx.fillStyle = '#fff';
        ctx.fillText(label, r.left + 3, r.top + 9);
      }
    }
    ctx.fillStyle = 'rgba(0,150,170,.95)';
    const hud = `debugPaintSizeEnabled · ${shown} widgets on screen · press p to hide`;
    const tw = ctx.measureText(hud).width + 16;
    ctx.fillRect(W - tw - 12, H - 34 - (window.innerWidth <= 760 ? 80 : 0), tw, 22);
    ctx.fillStyle = '#fff';
    ctx.fillText(hud, W - tw - 4, H - 19 - (window.innerWidth <= 760 ? 80 : 0));
  });
  return toggle;
}

/* PerformanceOverlay: real frame intervals and JS work per frame */
function initPerf() {
  const box = document.querySelector('.perf');
  const canvas = box.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  let on = false;
  const toggle = () => {
    on = !on; box.hidden = !on;
    toast(on ? 'PerformanceOverlay <b>on</b>: frame time and work per frame, measured live' : 'PerformanceOverlay off');
  };
  onFrame(() => {
    if (!on) return;
    const dpr = env.dpr; const W = 260; const H = 150;
    if (canvas.width !== W * dpr) { canvas.width = W * dpr; canvas.height = H * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const { frameTimes, workTimes, head } = frameStats();
    const graph = (arr, y0, h, label) => {
      const max = 33.4;
      ctx.fillStyle = 'rgba(255,255,255,.06)';
      ctx.fillRect(8, y0, W - 16, h);
      const n = arr.length; const bw = (W - 16) / n;
      let sum = 0; let worst = 0;
      for (let i = 0; i < n; i++) {
        const v = arr[(head + i) % n];
        sum += v; worst = Math.max(worst, v);
        const bh = Math.min(h, (v / max) * h);
        ctx.fillStyle = v > 16.9 ? '#FF4F1F' : '#53D18A';
        ctx.fillRect(8 + i * bw, y0 + h - bh, Math.max(1, bw - 0.3), bh);
      }
      const line = y0 + h - (16.67 / max) * h;
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.fillRect(8, line, W - 16, 1);
      ctx.font = '500 9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = '#EDEAE3';
      ctx.fillText(`${label} avg ${(sum / n).toFixed(1)}ms · worst ${worst.toFixed(1)}ms`, 12, y0 + 11);
    };
    graph(frameTimes, 8, 62, 'Frame');
    graph(workTimes, 78, 62, 'JS work');
  });
  return toggle;
}

function dumpTree() {
  const lines = [];
  const walk = (el, depth) => {
    if (depth > 9 || lines.length > 400) return;
    const cs = getComputedStyle(el);
    if (cs.display === 'none') return;
    const name = widgetName(el, cs);
    const id = el.id ? `#${el.id}` : '';
    const text = !el.children.length && el.textContent.trim() ? ` "${el.textContent.trim().slice(0, 40)}"` : '';
    lines.push(`${'│ '.repeat(Math.max(0, depth - 1))}${depth ? '└─' : ''}${name}${id}${text}`);
    [...el.children].forEach((c) => { if (!(c instanceof SVGElement) && c.tagName !== 'SCRIPT') walk(c, depth + 1); });
  };
  walk(document.querySelector('main'), 0);
  console.log(`%cdebugDumpApp()%c\n${lines.join('\n')}`, 'color:#FF4F1F;font-weight:bold', 'color:inherit;font-family:monospace');
  toast('Dumped the widget tree to the <b>console</b>');
}

export function initDevtools({ restart, replay }) {
  const togglePaint = initPaint();
  const togglePerf = initPerf();
  const help = document.querySelector('[data-help-panel]');
  const unknowns = document.querySelector('[data-unknowns-panel]');

  const commands = [
    ['r', 'Hot reload. Replays what\'s on screen, keeps your place.', () => {
      const t0 = performance.now();
      replay();
      const ms = Math.max(1, Math.round(performance.now() - t0));
      toast(`Performing hot reload… <b>Reloaded 1 of 1 libraries in ${ms}ms.</b>`);
      discover('reload');
    }],
    ['R', 'Hot restart. Back to the top, intro and all.', () => {
      const t0 = performance.now();
      restart();
      toast(`Performing hot restart… <b>Restarted application in ${Math.max(1, Math.round(performance.now() - t0))}ms.</b>`);
    }],
    ['p', 'Toggle debug paint: layout bounds and padding.', () => togglePaint()],
    ['P', 'Toggle the performance overlay.', () => togglePerf()],
    ['o', 'Switch platform: squircle icons (iOS) or circles (Android).', () => {
      env.platform = env.platform === 'ios' ? 'android' : 'ios';
      root.dataset.platform = env.platform;
      emit('platform:change', env.platform);
      toast(`Switched to <b>TargetPlatform.${env.platform === 'ios' ? 'iOS' : 'android'}</b>`);
      discover('platform');
    }],
    ['b', 'Toggle platform brightness.', () => {
      const on = root.classList.toggle('brightness-flip');
      toast(`Changed brightness to <b>Brightness.${on ? 'dark' : 'light'}</b>`);
      discover('brightness');
    }],
    ['s', 'Slow animations (timeDilation = 5.0).', () => {
      env.timeDilation = env.timeDilation === 1 ? 5 : 1;
      toast(`timeDilation = <b>${env.timeDilation.toFixed(1)}</b>`);
    }],
    ['w', 'Dump the widget tree to the console.', dumpTree],
    ['h', 'Show this list.', () => { if (!help.open) help.showModal(); }],
    ['q', 'Quit.', () => {
      const q = document.createElement('div');
      q.className = 'quit';
      q.innerHTML = '<div>Application finished.<br><br><b>Just kidding.</b> Press any key or tap to restart.</div>';
      document.body.appendChild(q);
      const back = () => { q.remove(); window.removeEventListener('keydown', back, true); };
      setTimeout(() => { window.addEventListener('keydown', back, true); q.addEventListener('pointerdown', back); }, 300);
    }],
  ];
  const map = new Map(commands.map(([k, , fn]) => [k, fn]));
  help.querySelector('[data-keys]').innerHTML = commands.map(([k, d]) => `<li><button type="button" data-key="${k}"><kbd>${k}</kbd><span>${d}</span></button></li>`).join('');
  help.addEventListener('click', (e) => {
    const k = e.target.closest('[data-key]')?.dataset.key;
    if (k) { help.close(); setTimeout(() => map.get(k)(), 120); }
  });

  document.querySelectorAll('[data-open-unknowns]').forEach((b) => b.addEventListener('click', () => unknowns.showModal()));

  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    if (document.querySelector('dialog[open]') && e.key !== 'Escape') return;
    const fn = map.get(e.key);
    if (fn) { fn(); e.preventDefault(); }
  });

  let taps = 0; let tapT = 0;
  document.querySelector('[data-build-number]')?.addEventListener('click', () => {
    clearTimeout(tapT);
    tapT = setTimeout(() => { taps = 0; }, 2500);
    taps++;
    if (taps >= 3 && taps < 7) toast(`You are now ${7 - taps} step${7 - taps === 1 ? '' : 's'} away from being a developer.`, 1500);
    if (taps === 7) {
      taps = 0;
      toast('<b>You are now a developer!</b>');
      discover('developer');
      setTimeout(() => help.showModal(), 700);
    }
  });

  const banner = [
    '%c af %c Ahmad Faraz, rendered from source',
    'background:#FF4F1F;color:#fff;font:600 13px Georgia;padding:4px 6px;border-radius:5px',
    'font:500 13px Georgia;color:inherit',
  ];
  console.log(...banner);
  console.log('%cNo frameworks, no bundler, nothing minified. Read it all: https://github.com/aahmadfaraz/ahmad-faraz\nThis page answers to flutter run keys. Press h on the page. Or try %cahmad.hire()', 'font:12px monospace;color:inherit', 'font:12px monospace;color:#FF4F1F');
  window.ahmad = Object.freeze({
    role: 'Senior Mobile Engineer',
    stack: ['Flutter', 'Dart', 'iOS', 'Android', 'LLMs'],
    based: 'Dubai, UAE',
    hire() {
      discover('console');
      return 'afarazdev@gmail.com. Say hi, and mention you found this in the console.';
    },
  });
}

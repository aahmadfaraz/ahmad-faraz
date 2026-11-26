import { emit } from './env.js';

const KEY = 'af.unknowns.v1';
const VISIT = 'af.visit.v1';

export const UNKNOWNS = [
  { id: 'paint', name: 'Debug paint', hint: 'Flutter developers press p to see the layout.' },
  { id: 'reload', name: 'Hot reload', hint: 'The fastest key in Flutter. Lowercase.' },
  { id: 'platform', name: 'Platform switch', hint: 'o is for the other OS.' },
  { id: 'brightness', name: 'Brightness flip', hint: 'b, for Brightness.' },
  { id: 'merge', name: 'Two became one', hint: 'Two phones want to be one.' },
  { id: 'stretch', name: 'Overstretched', hint: 'Some numbers have a breaking point.' },
  { id: 'developer', name: 'Developer mode', hint: 'Tap the build number. Seven times.' },
  { id: 'console', name: 'Console handshake', hint: 'Developers check the console.' },
];

function read(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
}

const found = new Set(read(KEY, []).filter((id) => UNKNOWNS.some((u) => u.id === id)));

export function isFound(id) { return found.has(id); }
export function foundCount() { return found.size; }

export function discover(id) {
  if (found.has(id)) return false;
  const u = UNKNOWNS.find((x) => x.id === id);
  if (!u) return false;
  found.add(id);
  write(KEY, [...found]);
  sync();
  toast(`Unknown unknown found: <b>${u.name}</b> · ${found.size}/${UNKNOWNS.length}`);
  if (found.size === UNKNOWNS.length) setTimeout(() => toast('All 8 found. You clearly read source code for fun. <b>afarazdev@gmail.com</b>', 7000), 1400);
  emit('unknown:found', { id, count: found.size });
  return true;
}

export function sync() {
  document.querySelectorAll('[data-unknown-count]').forEach((n) => { n.textContent = found.size; });
  document.querySelectorAll('[data-unknown-total]').forEach((n) => { n.textContent = UNKNOWNS.length; });
  const list = document.querySelector('[data-unknown-list]');
  if (list) {
    list.innerHTML = UNKNOWNS.map((u, i) => {
      const f = found.has(u.id);
      return `<li class="${f ? 'is-found' : ''}"><span>${f ? '✓' : String(i + 1).padStart(2, '0')}</span><span>${f ? u.name : '???'}<small>${u.hint}</small></span></li>`;
    }).join('');
  }
}

export function visit() {
  const prev = read(VISIT, null);
  write(VISIT, { n: (prev?.n || 0) + 1, at: Date.now(), last: prev?.last || null });
  return prev;
}
export function rememberChapter(id) {
  const v = read(VISIT, {});
  v.last = id;
  write(VISIT, v);
}

const toastsEl = () => document.querySelector('.toasts');
export function toast(html, ms = 3600) {
  const host = toastsEl();
  if (!host) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = html;
  host.appendChild(el);
  while (host.children.length > 3) host.firstElementChild.remove();
  setTimeout(() => { el.classList.add('is-out'); setTimeout(() => el.remove(), 450); }, ms);
}

const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
const mqCoarse = matchMedia('(pointer: coarse)');

export const env = {
  reduced: mqReduce.matches,
  coarse: mqCoarse.matches,
  dpr: Math.min(window.devicePixelRatio || 1, 2),
  vw: window.innerWidth,
  vh: window.innerHeight,
  platform: 'ios',
  timeDilation: 1,
  scrollY: window.scrollY,
};

const root = document.documentElement;
root.classList.toggle('reduced', env.reduced);
mqReduce.addEventListener('change', (e) => { env.reduced = e.matches; root.classList.toggle('reduced', e.matches); });
mqCoarse.addEventListener('change', (e) => { env.coarse = e.matches; });

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const easeInOut = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function rubberband(x, dim, c = 0.55) {
  const s = Math.sign(x);
  const a = Math.abs(x);
  return s * (1 - 1 / ((a * c) / dim + 1)) * dim;
}

export function pageTop(el) {
  let y = 0;
  for (let n = el; n; n = n.offsetParent) y += n.offsetTop;
  return y;
}

export function emit(name, detail) { window.dispatchEvent(new CustomEvent(name, { detail })); }

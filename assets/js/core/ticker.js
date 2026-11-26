import { env } from './env.js';

const subs = new Set();
const frameTimes = new Float32Array(120);
const workTimes = new Float32Array(120);
let head = 0;
let last = 0;
let running = false;

function frame(now) {
  const raw = last ? Math.min(now - last, 64) : 16.67;
  last = now;
  frameTimes[head] = raw;
  const dt = raw / 1000 / env.timeDilation;
  env.scrollY = window.scrollY;
  const t0 = performance.now();
  for (const fn of subs) fn(dt, now / 1000);
  workTimes[head] = performance.now() - t0;
  head = (head + 1) % frameTimes.length;
  if (running) requestAnimationFrame(frame);
}

export function onFrame(fn) {
  subs.add(fn);
  if (!running) { running = true; last = 0; requestAnimationFrame(frame); }
  return () => subs.delete(fn);
}

export function frameStats() { return { frameTimes, workTimes, head }; }

document.addEventListener('visibilitychange', () => {
  if (document.hidden) running = false;
  else if (!running && subs.size) { running = true; last = 0; requestAnimationFrame(frame); }
});

export const N = 1200;
export const STRIDE = 16;
export const COLS = 15;
export const ROWS = 32;
const NT = COLS * ROWS;
const DUST = 624;
const PI = Math.PI;
const TAU = PI * 2;

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

let seed = 20241;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const RND = new Float32Array(N * 4).map(() => rnd());

export const UV = new Float32Array(N * 4);
const crop = (600 / 1304) / (COLS / ROWS);
for (let i = 0; i < NT; i++) {
  const c = i % COLS; const r = (i / COLS) | 0;
  UV.set([c / COLS, (1 - crop) / 2 + (r * crop) / ROWS, 1 / COLS, crop / ROWS], i * 4);
}

export const anchors = { layers: [], gates: [], planets: [], nodes: [], moons: [], glow: [0, 0, 0] };

let B;
const P = (i, x, y, z) => { const o = i * 16; B[o] = x; B[o + 1] = y; B[o + 2] = z; };
const S = (i, x, y, z) => { const o = i * 16 + 3; B[o] = x; B[o + 1] = y; B[o + 2] = z; };
const R = (i, x, y, z) => { const o = i * 16 + 6; B[o] = x; B[o + 1] = y; B[o + 2] = z; };
const C = (i, r, g, b, e = 0) => { const o = i * 16 + 9; B[o] = r; B[o + 1] = g; B[o + 2] = b; B[o + 3] = e; };
const M = (i, t1, t2, ed) => { const o = i * 16 + 13; B[o] = t1; B[o + 1] = t2; B[o + 2] = ed; };
const rot = (x, y, z, rx, ry) => {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
  const y1 = y * cx - z * sx; const z1 = y * sx + z * cx;
  return [x * cy + z1 * sy, y1, -x * sy + z1 * cy];
};

function orbitCam(tgt, az, el, d, sx, sy, fov, aspect) {
  const ce = Math.cos(el), se = Math.sin(el), ca = Math.cos(az), sa = Math.sin(az);
  const dir = [ce * sa, se, ce * ca];
  const up = [-se * sa, ce, -se * ca];
  const right = [ca, 0, -sa];
  const visH = 2 * d * Math.tan((fov * PI) / 360); const visW = visH * aspect;
  const target = [0, 1, 2].map((k) => tgt[k] - right[k] * sx * visW - up[k] * sy * visH);
  return { eye: target.map((v, k) => v + dir[k] * d), target, up, fov };
}

/* 01 · Deconstruction: the phone and the layers under its pixels */
const SC = 0.2;
const PLATE_Y = [4.1, 2.75, 1.45, 0.15, -1.15];
const CHASSIS_Y = -2.45;
const LAYER_RECTS = [[0, 0, 1, 0.07], [0, 0.07, 1, 0.14], [0.07, 0.28, 0.93, 0.57], [0.02, 0.71, 1, 0.8], [0.02, 0.8, 0.98, 0.87], [0, 0.87, 1, 0.97]];
const RO_RECTS = [
  [0, 0, 1, 1, 0],
  [0, 0.07, 1, 0.14, 1], [0, 0.14, 1, 0.7, 1], [0, 0.7, 1, 1, 1],
  [0.04, 0.09, 0.1, 0.12, 2], [0.45, 0.085, 0.55, 0.125, 2], [0.9, 0.09, 0.96, 0.12, 2], [0.07, 0.28, 0.93, 0.57, 2],
  [0.02, 0.71, 1, 0.8, 2], [0.03, 0.8, 0.97, 0.87, 2], [0, 0.87, 1, 0.97, 2],
  [0.43, 0.29, 0.57, 0.35, 3], [0.09, 0.37, 0.91, 0.4, 3], [0.2, 0.405, 0.8, 0.435, 3],
  [0.07, 0.455, 0.93, 0.48, 3], [0.1, 0.485, 0.9, 0.51, 3], [0.07, 0.515, 0.93, 0.54, 3], [0.2, 0.545, 0.8, 0.565, 3],
  [0.03, 0.715, 0.49, 0.795, 3], [0.52, 0.715, 1, 0.795, 3], [0.05, 0.815, 0.1, 0.855, 3], [0.14, 0.82, 0.6, 0.85, 3], [0.87, 0.81, 0.96, 0.86, 3],
  [0.03, 0.88, 0.16, 0.95, 3], [0.23, 0.88, 0.38, 0.95, 3], [0.43, 0.875, 0.57, 0.955, 3], [0.63, 0.88, 0.77, 0.95, 3], [0.83, 0.88, 0.97, 0.95, 3],
  [0.06, 0.74, 0.1, 0.77, 4], [0.13, 0.73, 0.47, 0.78, 4], [0.55, 0.74, 0.59, 0.77, 4], [0.62, 0.73, 0.98, 0.78, 4],
  [0.07, 0.885, 0.12, 0.915, 4], [0.28, 0.885, 0.33, 0.915, 4], [0.475, 0.88, 0.525, 0.915, 4], [0.67, 0.885, 0.72, 0.915, 4],
];
const TREE_PARENT = [-1, 0, 0, 0, 1, 1, 1, 2, 3, 3, 3, 7, 7, 7, 8, 8, 9, 9, 10, 10];
const TREE_LEVEL = [0, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3];
const TREE_POS = (() => {
  const byLevel = [[], [], [], []];
  TREE_LEVEL.forEach((l, k) => byLevel[l].push(k));
  const pos = [];
  byLevel.forEach((ks, l) => ks.forEach((k, j) => { pos[k] = [((j + 0.5) / ks.length) * 2.7 - 1.35, -2.5 + l * 1.55]; }));
  return pos;
})();
const CODE = (() => {
  const IND = [0, 0, 1, 2, 2, 3, 3, 4, 4, 4, 3, 3, 4, 4, 3, 2, 2, 3, 3, 4, 4, 3, 2, 1, 1, 2, 2, 1, 0, 0];
  const PAL = [[1, 0.42, 0.2, 0.7], [0.94, 0.88, 0.78, 0.3], [1, 0.74, 0.36, 0.4], [0.4, 0.37, 0.35, 0.1]];
  const out = [];
  IND.forEach((ind, l) => {
    const x0 = -1.35 + ind * 0.2; const avail = 2.7 - ind * 0.2;
    const w1 = avail * (0.16 + 0.28 * rnd()); const w2 = l % 6 === 5 ? 0 : avail * (0.12 + 0.36 * rnd());
    const z = -3.0 + l * 0.205;
    out.push({ x: x0, w: w1, z, c: PAL[rnd() < 0.45 ? 0 : 1] });
    out.push({ x: x0 + w1 + 0.07, w: w2, z, c: PAL[rnd() < 0.5 ? 2 : rnd() < 0.5 ? 1 : 3] });
  });
  return out;
})();

function f1(q, t, v) {
  const e = v.reduced ? (q > 0.2 ? 1 : 0) : smooth(0.08, 0.5, q);
  const sp = v.reduced ? 0 : smooth(0.8, 1, q);
  const bob = v.reduced ? 0 : Math.sin(t * 0.9) * 0.05 * (1 - e);
  const ek = (k) => (v.reduced ? e : smooth(0.08 + k * 0.035, 0.42 + k * 0.035, q));
  const plate = (k) => lerp(-0.24, PLATE_Y[k], ek(k)) + bob;

  const yP = PLATE_Y[0] * ek(0) + bob;
  const gap = lerp(0.996, 0.9, e);
  for (let i = 0; i < NT; i++) {
    const c = i % COLS; const r = (i / COLS) | 0;
    const ra = RND[i * 4], rb = RND[i * 4 + 1], rc = RND[i * 4 + 2];
    let x = (c - 7) * SC, z = (r - 15.5) * SC, y = yP;
    if (sp > 0) {
      x *= 1 + sp * 0.85; z *= 1 + sp * 0.55;
      y += sp * ((ra - 0.5) * 3.2 + Math.sin(c * 0.6 + r * 0.35 + t * 0.8) * 0.35);
    }
    P(i, x, y, z); S(i, SC * gap, SC * gap, 0.04 + 0.05 * e);
    R(i, -PI / 2 + sp * (rb - 0.5) * 1.4, sp * (rc - 0.5) * 1.4, 0);
    C(i, 0.07, 0.065, 0.062, 0); M(i, 1, 0, e * 0.07 + sp * 0.35);
  }

  P(480, 0, lerp(-0.19, CHASSIS_Y, ek(5)) + bob, 0); S(480, 3.32, 0.34, 6.78); R(480, 0, 0, 0);
  C(480, 0.06, 0.055, 0.052, 0); M(480, 0, 0, 0.35);
  P(481, 0.75, lerp(-0.4, CHASSIS_Y - 0.21, ek(5)) + bob, -2.3); S(481, 1.25, 0.08, 1.25); R(481, 0, 0, 0);
  C(481, 0.08, 0.075, 0.07, 0); M(481, 0, 0, 0.5);

  const yL = plate(1);
  LAYER_RECTS.forEach(([x0, y0, x1, y1], k) => {
    const i = 482 + k;
    P(i, ((x0 + x1) / 2 - 0.5) * 3, yL + k * 0.1 * e, ((y0 + y1) / 2 - 0.5) * 6.4);
    S(i, (x1 - x0) * 3 * 0.98, 0.05, (y1 - y0) * 6.4 * 0.96); R(i, 0, 0, 0);
    C(i, 0.13, 0.11, 0.1, 0.08); M(i, 0, 0, 1);
  });

  const yR = plate(2);
  RO_RECTS.forEach(([x0, y0, x1, y1, lv], k) => {
    const i = 488 + k;
    P(i, ((x0 + x1) / 2 - 0.5) * 3, yR + lv * 0.06 * e, ((y0 + y1) / 2 - 0.5) * 6.4);
    S(i, (x1 - x0) * 3, 0.02, (y1 - y0) * 6.4); R(i, 0, 0, 0);
    C(i, 0.04, 0.037, 0.035, 0); M(i, 0, 0, 1);
  });

  const yT = plate(3);
  TREE_POS.forEach(([x, z], k) => {
    const i = 524 + k;
    P(i, x, yT + 0.11 * e, z); S(i, 0.2, 0.2, 0.2); R(i, 0, 0, 0); C(i, 1, 0.72, 0.4, 0.28); M(i, 0, 0, -0.35);
    if (k > 0) {
      const [px, pz] = TREE_POS[TREE_PARENT[k]]; const j = 543 + k;
      const dx = x - px, dz = z - pz;
      P(j, (x + px) / 2, yT + 0.11 * e, (z + pz) / 2); S(j, 0.025, 0.025, Math.hypot(dx, dz));
      R(j, 0, Math.atan2(dx, dz), 0); C(j, 1, 0.36, 0.14, 0.85); M(j, 0, 0, 0);
    }
  });
  P(563, 0, yT - 0.01, 0); S(563, 3.0, 0.01, 6.4); R(563, 0, 0, 0); C(563, 0.045, 0.04, 0.038, 0); M(563, 0, 0, 0.7);

  const yC = plate(4);
  CODE.forEach((b, k) => {
    const i = 564 + k;
    P(i, b.x + b.w / 2, yC, b.z); S(i, b.w, 0.03, 0.1); R(i, 0, 0, 0); C(i, b.c[0], b.c[1], b.c[2], b.c[3]); M(i, 0, 0, 0);
  });

  dust(t, v, (i, ra, rb, rc) => {
    const r = 9 + ra * 22; const th = rb * TAU + (v.reduced ? 0 : t * 0.015 * (0.5 + rc)); const ph = Math.acos(2 * rc - 1);
    return [r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.6 + 1, r * Math.sin(ph) * Math.sin(th)];
  }, [0.62, 0.52, 0.44, 0.35]);

  PLATE_Y.forEach((_, k) => { anchors.layers[k] = [1.5, k === 0 ? yP : plate(k), -2.7]; });
  anchors.glow = [0, lerp(0, 1.2, e), 0];
}

let dustScale = 1;
function dust(t, v, place, col, from = DUST) {
  for (let i = from; i < N; i++) {
    const ra = RND[i * 4], rb = RND[i * 4 + 1], rc = RND[i * 4 + 2], rd = RND[i * 4 + 3];
    const [x, y, z] = place(i, ra, rb, rc, rd);
    const s = (0.03 + 0.06 * rd) * dustScale;
    P(i, x, y, z); S(i, s, s, s); R(i, ra * 6, rb * 6, 0); C(i, col[0], col[1], col[2], col[3]); M(i, 0, 0, 0);
  }
}

function cam1(q, t, v) {
  const e = v.reduced ? (q > 0.2 ? 1 : 0) : smooth(0.06, 0.5, q);
  const az = lerp(0, 0.62, e) + (v.reduced ? 0 : q * 0.3 + Math.sin(t * 0.2) * 0.03);
  const el = lerp(1.3, 0.56, e);
  const d = lerp(v.mobile ? 22 : 15.5, v.mobile ? 31 : 21.5, e);
  const sx = v.mobile ? lerp(0, -0.15, e) : lerp(0.22, 0.03, e);
  const sy = v.mobile ? lerp(-0.13, -0.15, e) : lerp(0, -0.04, e);
  return orbitCam([0, lerp(0, 0.9, e), 0], az, el, d, sx, sy, 35, v.aspect);
}

/* 02 · Inside the engineer's mind: a corridor that twists as you walk it */
const GAP = 14, G0 = -8, NG = 6, KTW = PI / 92;
export const GATE_Z = Array.from({ length: NG }, (_, g) => G0 - g * GAP);
const tw = (z) => -z * KTW;
function twist(x, y, z, ph = tw(z)) {
  const c = Math.cos(ph), s = Math.sin(ph); const yy = y - 2.5;
  return [x * c - yy * s, x * s + yy * c + 2.5, z];
}
export function camZ(q, v) {
  if (v.reduced) {
    const stops = [7, -15, -29, -43, -57, -70];
    return stops[Math.min(stops.length - 1, Math.floor(q * stops.length))];
  }
  return lerp(7, -70, q);
}

const STONE = [0.17, 0.15, 0.135], GATE = [0.2, 0.17, 0.15], STAIR = [0.15, 0.135, 0.12];

function f2(q, t, v) {
  for (let i = 0; i < NT; i++) {
    const c = i % 6; const r = (i / 6) | 0;
    const z = 7 - r * 1.1; const ph = tw(z);
    const [x, y] = twist((c - 2.5) * 1.0, -0.07, z, ph);
    const pulse = v.reduced ? 0 : Math.pow(Math.max(0, Math.sin(z * 0.32 + t * 1.6 + (c === 0 || c === 5 ? 0.6 : 0))), 18);
    P(i, x, y, z); S(i, 0.97, 1.06, 0.14); R(i, -PI / 2, 0, ph);
    C(i, 0.1, 0.09, 0.082, 0); M(i, 0, 0, 0.08 + pulse * 0.5);
  }
  let a = 480;
  const box = (x, y, z, sx, sy, sz, col = STONE, em = 0, edge = -0.45, extraRoll = 0) => {
    const ph = tw(z); const [X, Y] = twist(x, y, z, ph);
    P(a, X, Y, z); S(a, sx, sy, sz); R(a, 0, 0, ph + extraRoll); C(a, col[0], col[1], col[2], em); M(a, 0, 0, edge); a++;
  };
  GATE_Z.forEach((z, g) => {
    const exit = g === NG - 1;
    const col = exit ? [1, 0.42, 0.16] : GATE, em = exit ? 0.75 : 0, ed = exit ? 0.5 : 0.45;
    box(-3.65, 2.7, z, 0.9, 5.4, 0.9, col, em, ed);
    box(3.65, 2.7, z, 0.9, 5.4, 0.9, col, em, ed);
    box(0, 6.1, z, 8.2, 1.4, 0.9, col, em, ed);
    const ph = tw(z);
    anchors.gates[g] = [twist(-4.1, 6.1, z + 0.46, ph), twist(4.1, 6.1, z + 0.46, ph), z];
  });
  for (let j = 0; j < 24; j++) {
    const z = 5.5 - j * 3.5;
    box(-2.8, 2.5, z, 0.35, 5, 0.35); box(2.8, 2.5, z, 0.35, 5, 0.35);
  }
  for (let j = 0; j < 24; j++) box(0, 5.1, 5.5 - j * 3.5, 5.95, 0.22, 0.3);
  for (let s = 0; s < 27; s++) box(-8.5, -1 + s * 0.5, -6 - s * 1.0, 2.4, 0.35, 1.1, STAIR);
  for (let s = 0; s < 27; s++) box(9, 13 - s * 0.5, -30 - s * 1.0, 2.4, 0.35, 1.1, STAIR, 0, -0.45, PI);
  a = DUST;
  for (let s = 0; s < 30; s++) box(-14 + s * 0.95, 8 + s * 0.35, -44, 0.9, 0.3, 2.2, STAIR);
  for (let s = 0; s < 30; s++) box(-3 + s * 0.15, -3 - s * 0.45, -58 - s * 0.9, 2.2, 0.3, 0.9, STAIR);
  const cz = camZ(q, v);
  dustScale = 0.6;
  dust(t, v, (i, ra, rb, rc, rd) => {
    let z = 8 - ra * 90;
    if (Math.abs(z - cz) < 4) z = cz - 4 - ra * 3;
    const [x, y] = twist((rb - 0.5) * 5.4 + (v.reduced ? 0 : Math.sin(t * 0.2 + i) * 0.2), 0.3 + rc * 4.6 + (v.reduced ? 0 : Math.sin(t * 0.3 + i * 1.7) * 0.15), z);
    return [x, y, z];
  }, [0.95, 0.36, 0.13, 0.6], DUST + 60);
  dustScale = 1;
  anchors.glow = twist(0, 2.5, -400, tw(camZ(q, v)));
}

function cam2(q, t, v) {
  const z = camZ(q, v); const ph = tw(z);
  const bob = v.reduced ? 0 : Math.sin(t * 0.6) * 0.03;
  return { eye: twist(0, 1.75 + bob, z, ph), target: twist(0, 2.1, z - 12, ph), up: [-Math.sin(ph), Math.cos(ph), 0], fov: v.mobile ? 74 : 60 };
}

/* 03 · Living projects: a circuit board under the apps */
const CHIPS = Array.from({ length: 24 }, () => ({ x: (rnd() - 0.5) * 22, z: (rnd() - 0.5) * 18, w: 1.4 + rnd() * 1.8, d: 1.4 + rnd() * 1.8 }));
const TRACES = Array.from({ length: 60 }, () => ({ x: (rnd() - 0.5) * 24, z: (rnd() - 0.5) * 20, len: 1.5 + rnd() * 5, ax: rnd() < 0.5 }));

function f3(q, t, v) {
  for (let i = 0; i < NT; i++) {
    const c = i % 24; const r = (i / 24) | 0;
    const x = (c - 11.5) * 1.05, z = (r - 9.5) * 1.05;
    let h = 0.2 + 0.55 * RND[i * 4] * RND[i * 4];
    if (!v.reduced) h += 0.06 * Math.sin(t * 0.8 + c * 0.4 + r * 0.3);
    const pulse = v.reduced ? 0 : Math.pow(Math.max(0, Math.sin(c * 0.45 - r * 0.25 + t * 1.2)), 12);
    P(i, x, h / 2, z); S(i, 1.0, h, 1.0); R(i, 0, 0, 0); C(i, 0.065, 0.06, 0.057, 0); M(i, 0, 0, 0.08 + pulse * 0.6);
  }
  let a = 480;
  CHIPS.forEach((ch) => { P(a, ch.x, 0.95, ch.z); S(a, ch.w, 0.3, ch.d); R(a, 0, 0, 0); C(a, 0.11, 0.1, 0.095, 0); M(a, 0, 0, 0.55); a++; });
  for (let k = 0; k < 60; k++) {
    const ch = CHIPS[k % 24]; const side = (k / 24) | 0; const f = RND[(k + 700) * 4];
    const x = ch.x + (side === 1 ? (f - 0.5) * ch.w : (side === 0 ? -1 : 1) * (ch.w / 2 + 0.12));
    const z = ch.z + (side === 1 ? ch.d / 2 + 0.12 : (f - 0.5) * ch.d);
    P(a, x, 0.9, z); S(a, 0.12, 0.12, 0.12); R(a, 0, 0, 0); C(a, 1, 0.64, 0.3, 0.6); M(a, 0, 0, 0); a++;
  }
  TRACES.forEach((tr) => {
    P(a, tr.x, 0.82, tr.z); S(a, tr.ax ? tr.len : 0.05, 0.03, tr.ax ? 0.05 : tr.len); R(a, 0, 0, 0);
    C(a, 0.95, 0.46, 0.2, 0.45); M(a, 0, 0, 0); a++;
  });
  dust(t, v, (i, ra, rb, rc) => [(ra - 0.5) * 30 + (v.reduced ? 0 : Math.sin(t * 0.1 + i) * 0.3), 1.5 + rb * 6 + (v.reduced ? 0 : Math.sin(t * 0.25 + i * 0.7) * 0.2), (rc - 0.5) * 26], [0.62, 0.54, 0.46, 0.3]);
  anchors.glow = [0, 0, 0];
}

function cam3(q, t, v) {
  return orbitCam([0, 0, lerp(2.5, -2.5, q)], 0.78 + (v.reduced ? 0 : (q - 0.5) * 0.5), 0.9, v.mobile ? 34 : 25, 0, 0, 35, v.aspect);
}

/* 04 · The interconnected mind: worlds of skills, wired to where they were used */
const NW = 6, MOONS = 10;
const RADII = [4.4, 5.8, 7.2, 8.6, 10.0, 11.4];
const INC = [0.1, -0.16, 0.07, 0.2, -0.12, 0.05];
const NODE = [0, 1.2, 2.5, 3.6, 4.9, 5.8];
const BASE = NODE.map((n, k) => n + 0.5 + (k * TAU) / NW);
const RING_N = RADII.map((r) => Math.round(r * 5.4));
const PCOL = [[0.38, 0.66, 1], [0.66, 0.55, 1], [0.31, 0.85, 0.71], [1, 0.71, 0.3], [1, 0.48, 0.53], [0.92, 0.83, 0.65]];
anchors.moons = Array.from({ length: NW }, () => []);
const fib = (j, n) => {
  const y = 1 - ((j + 0.5) / n) * 2; const r = Math.sqrt(1 - y * y); const th = j * 2.399963;
  return [Math.cos(th) * r, y, Math.sin(th) * r];
};
const orbitPoint = (k, th) => {
  const R0 = RADII[k]; const x = R0 * Math.cos(th), z = R0 * Math.sin(th);
  const y1 = -z * Math.sin(INC[k]), z1 = z * Math.cos(INC[k]);
  const n = NODE[k];
  return [x * Math.cos(n) + z1 * Math.sin(n), y1, -x * Math.sin(n) + z1 * Math.cos(n)];
};
const facing = (nx, ny, nz) => [-Math.asin(clamp(ny, -1, 1)), Math.atan2(nx, nz)];
const orbAng = (t, v) => ({ az: 0.2 + (v.reduced ? 0 : t * 0.025) + v.drag[0], el: clamp(0.42 + v.drag[1], 0.08, 1.3) });
const basis = (az, el) => {
  const ce = Math.cos(el), se = Math.sin(el), ca = Math.cos(az), sa = Math.sin(az);
  return { right: [ca, 0, -sa], up: [-se * sa, ce, -se * ca], dir: [ce * sa, se, ce * ca] };
};
const ZERO = new Array(NW).fill(0);
let foc = { f: 0, p: [0, 0, 0] };

function f4(q, t, v) {
  const tt = v.reduced ? 0 : t;
  const ot = v.reduced ? 0 : (v.ot ?? t);
  const w = v.wts || ZERO;
  const { right, up, dir } = basis(orbAng(t, v).az, orbAng(t, v).el);
  const at = (c, x, y, z = 0) => [0, 1, 2].map((k) => c[k] + right[k] * x + up[k] * y + dir[k] * z);
  const spin = tt * 0.08;
  const F = Math.min(1, w.reduce((x, y) => x + y, 0)); const sun = 1 - 0.62 * ease(F);
  for (let j = 0; j < 140; j++) {
    const n = fib(j, 140); const [x, y, z] = rot(n[0], n[1], n[2], 0, spin);
    const [px, py] = facing(x, y, z);
    P(j, x * 1.55 * sun, y * 1.55 * sun, z * 1.55 * sun); S(j, 0.34 * sun, 0.34 * sun, 0.16 * sun); R(j, px, py, 0); C(j, 0.95, 0.46, 0.18, 0.55 - 0.2 * F); M(j, 0, 0, 0.6);
  }
  let fs = 0; const fp = [0, 0, 0];
  const col = (k) => (v.wcol && v.wcol[k]) || PCOL[k];
  for (let k = 0; k < NW; k++) {
    const c = orbitPoint(k, BASE[k] + ot * (0.16 / Math.sqrt(RADII[k])));
    anchors.planets[k] = c;
    fs += w[k]; c.forEach((x, d) => { fp[d] += x * w[k]; });
    const pc = col(k), wk = w[k];
    for (let j = 0; j < 50; j++) {
      const i = 140 + k * 50 + j;
      const n = fib(j, 50); const [x, y, z] = rot(n[0], n[1], n[2], 0.3, tt * 0.3 + k);
      const [px, py] = facing(x, y, z);
      const shrink = 1 - 0.4 * F * (1 - wk);
      const r0 = (0.6 + wk * 0.16) * shrink, bs = 0.21 * shrink;
      P(i, c[0] + x * r0, c[1] + y * r0, c[2] + z * r0); S(i, bs, bs, bs); R(i, px, py, 0);
      C(i, pc[0], pc[1], pc[2], 0.16 * (1 - 0.4 * F) + wk * 0.5); M(i, 0, 0, -(0.2 + wk * 0.45));
    }
  }
  foc = { f: Math.min(1, fs), p: fs > 1e-4 ? fp.map((x) => x / fs) : [0, 0, 0] };
  let i = 440;
  RING_N.forEach((n, k) => {
    const pc = col(k), lit = 0.14 + w[k] * 0.6;
    for (let j = 0; j < n; j++) {
      const p = orbitPoint(k, (j / n) * TAU);
      P(i, p[0], p[1], p[2]); S(i, 0.07, 0.07, 0.07); R(i, 0, 0, 0);
      C(i, lerp(0.8, pc[0], 0.5), lerp(0.66, pc[1], 0.5), lerp(0.45, pc[2], 0.5), lit); M(i, 0, 0, 0);
      i++;
    }
  });
  const src = v.src || [];
  for (let m = 0; m < 6; m++) {
    const th = -1.2 + (m * TAU) / 6; const home = [14.8 * Math.cos(th), 0, 14.8 * Math.sin(th)];
    let pull = 0; const acc = [0, 0, 0];
    for (let k = 0; k < NW; k++) {
      const h = src[k] ? src[k].indexOf(m) : -1;
      if (h < 0 || w[k] < 1e-4) continue;
      const n = src[k].length; const zig = v.mobile && n > 3;
      const ang = -PI / 2 + (h - (n - 1) / 2) * (v.mobile ? (zig ? 0.47 : 0.42) : 0.5);
      const rr = v.mobile ? 3.5 + (zig && h % 2 ? 0.8 : 0) : 4.3;
      const p = at(anchors.planets[k], Math.cos(ang) * (v.mobile ? (zig ? 3.6 : rr) : rr * 1.25), Math.sin(ang) * rr - (v.mobile ? 0.6 : 0));
      p.forEach((x, d) => { acc[d] += x * w[k]; }); pull += w[k];
    }
    pull = Math.min(1, pull);
    const p = home.map((x, d) => x * (1 - pull) + acc[d]);
    anchors.nodes[m] = p; const j = i + m;
    P(j, p[0], p[1], p[2]); S(j, 0.34, 0.34, 0.34); R(j, tt * 0.5, tt * 0.3, 0); C(j, 1, 0.66, 0.32, 0.45); M(j, 0, 0, 0.5);
  }
  i += 6;
  for (let k = 0; k < NW; k++) {
    const n = (v.moonN && v.moonN[k]) || 0; const wk = w[k]; const e = ease(clamp(wk));
    const c = anchors.planets[k], pc = col(k);
    for (let j = 0; j < MOONS; j++, i++) {
      if (j >= n) { P(i, c[0], c[1], c[2]); S(i, 0, 0, 0); continue; }
      const a = ((j + 0.5) / n) * TAU + ot * 0.1 + k;
      const rx = (v.mobile ? 2.85 : 2.7) * e, ry = (v.mobile ? 2.5 : 1.95) * e;
      const p = at(c, Math.cos(a) * rx, Math.sin(a) * ry, Math.sin(a) * 0.5 * e);
      anchors.moons[k][j] = p;
      const s = 0.26 * smooth(0, 0.6, wk);
      P(i, p[0], p[1], p[2]); S(i, s, s, s); R(i, tt * 0.4 + j, tt * 0.3 + k, 0); C(i, pc[0], pc[1], pc[2], 0.9); M(i, 0, 0, -0.6);
    }
  }
  dust(t, v, (k, ra, rb, rc) => {
    const r = 42 + ra * 30; const th = rb * TAU; const ph = Math.acos(2 * rc - 1);
    return [r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)];
  }, [1, 0.9, 0.78, 1.0], i);
  anchors.glow = [0, 0, 0];
}

function cam4(q, t, v) {
  const { az, el } = orbAng(t, v);
  const f = foc.f;
  const tgt = foc.p.map((x) => x * f);
  const d = lerp(v.mobile ? 52 : 37, v.mobile ? 27.5 : 21, f);
  const sx = lerp(v.mobile ? 0 : -0.07, v.mobile ? 0 : -0.1, f);
  const sy = lerp(v.mobile ? 0.04 : 0, v.mobile ? 0.085 : 0.02, f);
  return orbitCam(tgt, az, el, d, sx, sy, 35, v.aspect);
}

/* 05 · Reconstruction: the blocks build a rocket, then launch it */
const VX = 0.34;
const ROCKET = (() => {
  const out = [];
  const shell = (r, th) => { const pts = []; const n = Math.ceil(r); for (let x = -n; x <= n; x++) for (let z = -n; z <= n; z++) { const d = Math.hypot(x, z); if (d <= r + 0.01 && d > r - th) pts.push([x, z]); } return pts; };
  for (let ly = 0; ly < 20; ly++) shell(3.6, 1.15).forEach(([x, z]) => out.push({ k: ly === 3 || ly === 4 || ly === 16 ? 'band' : 'body', x, y: ly, z }));
  [3.4, 3.1, 2.7, 2.2, 1.7, 1.15, 0.6].forEach((r, i) => (r < 2.3 ? shell(r, 9) : shell(r, 1.2)).forEach(([x, z]) => out.push({ k: 'nose', x, y: 20 + i, z })));
  [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz]) => { for (let o = 1; o <= 3; o++) for (let y = -2; y <= 5 - 2 * o; y++) out.push({ k: 'fin', x: dx * (3 + o), y, z: dz * (3 + o) }); });
  [-1, -2].forEach((ly, i) => shell(i ? 2.4 : 2.0, 1.0).forEach(([x, z]) => out.push({ k: 'nozzle', x, y: ly, z })));
  return out;
})();
const NR = ROCKET.length, PAD0 = NR, NPAD = 49, FL0 = PAD0 + NPAD, NFL = 150, SM0 = FL0 + NFL, NSM = 264, ST0 = SM0 + NSM, PORT = N - 1;
UV.set([0, 0, 1, 1], PORT * 4);
const RCOL = { body: [0.9, 0.85, 0.77], band: [1, 0.36, 0.13], nose: [1, 0.36, 0.13], fin: [1, 0.36, 0.13], nozzle: [0.17, 0.155, 0.15] };
const PORT_Y = 13;
export const rocketAt = (v) => (v.mobile ? [0, -2.6, 0] : [3.6, -3.8, 0]);
export function launch(q, v) {
  if (v.reduced) {
    const u = q > 0.62 ? 1 : 0;
    return { b: q > 0.04 ? 1 : 0, power: q > 0.44 ? 1 : 0, smoke: q > 0.44 ? 1 : 0, u, ...fly(u, v), tilt: -0.32 * u, pitch: -0.8 * u };
  }
  const u = clamp((q - 0.54) / 0.3, 0, 1.4), uc = Math.min(1, u);
  return { b: smooth(0.02, 0.3, q), power: smooth(0.44, 0.53, q), smoke: smooth(0.42, 0.56, q), u, ...fly(u, v), tilt: -0.32 * uc * uc, pitch: -0.8 * uc };
}
const fly = (u, v) => { const h = 40 * Math.pow(u, 2.2); return { h: h * 0.36, dz: -h * 1.3, dx: h * (v.mobile ? 0.3 : 0.5) }; };
const flight = (O, uu, v) => { const f = fly(uu, v); return [O[0] + f.dx, O[1] + f.h, O[2] + f.dz]; };

function f5(q, t, v) {
  const O = rocketAt(v), L = launch(q, v);
  const tt = v.reduced ? 0 : t;
  const yaw = -0.25 + (v.reduced ? 0 : Math.sin(tt * 0.5) * 0.08);
  const shake = v.reduced ? 0 : L.power * Math.max(0, 1 - L.u) * 0.045;
  const sh = [Math.sin(tt * 53) * shake, 0, Math.cos(tt * 47) * shake];
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cz = Math.cos(L.tilt), sz = Math.sin(L.tilt), cx = Math.cos(L.pitch), sx = Math.sin(L.pitch);
  const toWorld = (x, y0, z0) => {
    const y = y0 * cx - z0 * sx, z = y0 * sx + z0 * cx;
    const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
    const x2 = x1 * cz - y * sz, y2 = x1 * sz + y * cz;
    return [O[0] + L.dx + x2 + sh[0], O[1] + L.h + y2, O[2] + L.dz + z1 + sh[2]];
  };
  const landing = (ly, ra) => clamp((L.b - (((ly + 2) / 29) * 0.78 + ra * 0.1)) / 0.1);
  ROCKET.forEach((vx, j) => {
    const ra = RND[j * 4], rb = RND[j * 4 + 1], rc = RND[j * 4 + 2], rd = RND[j * 4 + 3];
    const pj = landing(vx.y, ra), e = 1 - Math.pow(1 - pj, 3), off = 1 - e;
    const [x, y, z] = toWorld(vx.x * VX, vx.y * VX, vx.z * VX);
    const c = RCOL[vx.k];
    P(j, x + (rc - 0.5) * 6 * off, y + off * (4 + rb * 5), z + (rd - 0.5) * 6 * off);
    S(j, VX * 0.96, VX * 0.96, VX * 0.96); R(j, L.pitch + off * ra * 6, yaw + off * rb * 6, L.tilt);
    const glow = vx.k === 'nozzle' ? L.power * 0.9 : 0;
    C(j, c[0], c[1], c[2], glow); M(j, 0, 0, -0.22);
  });
  const padTop = O[1] - 2.5 * VX;
  for (let k = 0; k < NPAD; k++) {
    const i = PAD0 + k, ra = RND[i * 4], rb = RND[i * 4 + 1];
    const gx = (k % 7) - 3, gz = ((k / 7) | 0) - 3;
    const pj = clamp((L.b - ra * 0.08) / 0.1), off = 1 - (1 - Math.pow(1 - pj, 3));
    const d = Math.hypot(gx, gz);
    P(i, O[0] + gx * 1.04, padTop - 0.16 + off * (3 + rb * 4), O[2] + gz * 1.04); S(i, 1, 0.32, 1); R(i, off * ra * 4, 0, 0);
    C(i, 0.13, 0.12, 0.115, L.power * Math.max(0, 1 - L.u) * 0.5 * Math.max(0, 1 - d / 3.5)); M(i, 0, 0, 0.3);
  }
  const nz = toWorld(0, -2.6 * VX, 0);
  for (let k = 0; k < NFL; k++) {
    const i = FL0 + k, ra = RND[i * 4], rb = RND[i * 4 + 1], rc = RND[i * 4 + 2];
    const ph = v.reduced ? ra : (tt * 2.4 + ra) % 1;
    const spread = (0.3 + ph * 0.9) * (1 + L.u * 0.5);
    const len = 1.1 + 3.6 * Math.min(1, L.u * 3);
    let y = nz[1] - ph * len;
    let x = nz[0] + (rb - 0.5) * spread, z = nz[2] + (rc - 0.5) * spread;
    if (y < padTop + 0.12) { const push = (padTop + 0.12 - y) * 2.2; const a = rb * TAU; x += Math.cos(a) * push; z += Math.sin(a) * push; y = padTop + 0.12; }
    const sz = (0.34 - 0.22 * ph) * L.power;
    const col = ph < 0.35 ? [1, lerp(0.9, 0.5, ph / 0.35), lerp(0.6, 0.16, ph / 0.35)] : [lerp(1, 0.45, (ph - 0.35) / 0.65), lerp(0.5, 0.1, (ph - 0.35) / 0.65), lerp(0.16, 0.04, (ph - 0.35) / 0.65)];
    P(i, x, y, z); S(i, sz, sz, sz); R(i, ra * 6 + tt, rb * 6, 0); C(i, col[0], col[1], col[2], 2.2 * (1 - ph)); M(i, 0, 0, 0);
  }
  const fade = v.reduced ? (q > 0.74 ? 1 : 0) : smooth(0.74, 0.95, q);
  const trailOn = smooth(0, 0.06, L.u), padSmoke = L.smoke * (1 - fade);
  for (let k = 0; k < NSM; k++) {
    const i = SM0 + k, ra = RND[i * 4], rb = RND[i * 4 + 1], rc = RND[i * 4 + 2], rd = RND[i * 4 + 3];
    let x, y, z, sz, em = 0;
    if (rd < 0.5) {
      const ph = v.reduced ? ra : (tt * 0.16 + ra) % 1;
      const th = rb * TAU, rr = 1 + ph * (2.6 + 3.6 * L.smoke);
      x = O[0] + Math.cos(th) * rr; z = O[2] + Math.sin(th) * rr * 0.8; y = padTop + 0.3 + ph * ph * 2.4 * rc;
      sz = (0.4 + 1.1 * ph) * padSmoke * (1 - ph * ph * ph);
      em = 0.35 * L.power * Math.max(0, 1 - L.u) * (1 - ph);
    } else {
      const sp = ra;
      const p = flight(O, L.u * sp, v);
      const age = 1 - sp, j = 0.25 + age * 2.2, puff = v.reduced ? 1 : 0.85 + 0.15 * Math.sin(tt * 1.3 + i);
      x = p[0] + (rb - 0.5) * j; y = p[1] - 2.6 * VX + (rc - 0.5) * j * 0.6; z = p[2] + (rd - 0.75) * j;
      sz = (0.16 + age * 0.75) * trailOn * puff * (1 - fade * Math.sqrt(age));
      em = 0.9 * Math.pow(sp, 10) * trailOn;
    }
    P(i, x, y, z); S(i, sz, sz, sz); R(i, ra * 6, rb * 6 + tt * 0.1, 0); C(i, 0.56, 0.51, 0.47, em); M(i, 0, 0, 0);
  }
  dust(t, v, (i, ra, rb, rc) => {
    const r = 46 + ra * 30; const th = PI * (0.15 + rb * 0.7) + PI; const ph = 0.2 + rc * 1.4;
    return [r * Math.cos(th) * Math.sin(ph), r * Math.cos(ph) + 8, r * Math.sin(th) * Math.sin(ph) - 20];
  }, [1, 0.88, 0.74, 0.9], ST0);
  {
    const pj = landing(PORT_Y, 0.5), off = Math.pow(1 - pj, 3);
    const [x, y, z] = toWorld(0, PORT_Y * VX, 3.6 * VX + 0.2);
    P(PORT, x, y + off * 6, z); S(PORT, 1.2 * pj, 1.2 * pj, 0.12); R(PORT, L.pitch, yaw, L.tilt); C(PORT, 0.1, 0.09, 0.09, 0); M(PORT, 0, 1, 0);
  }
  anchors.glow = L.power > 0 ? nz : [O[0], O[1] + 3, O[2]];
}

function cam5(q, t, v) {
  const O = rocketAt(v), L = launch(q, v);
  const follow = Math.min(L.h, v.mobile ? 6 : 6.5) * 0.8;
  const tgt = [O[0], O[1] + (v.mobile ? 4.2 : 4.4) + follow, 0];
  const tt = v.reduced ? 0 : t;
  return orbitCam(tgt, -0.25 + Math.sin(tt * 0.15) * 0.03, -0.05, v.mobile ? 34 : 21, v.mobile ? 0 : 0.17, v.mobile ? 0.02 : 0, 35, v.aspect);
}

/* timeline */
const FORM = [f1, f2, f3, f4, f5];
const CAMS = [cam1, cam2, cam3, cam4, cam5];

export const THEMES = [
  { bg: [0.032, 0.029, 0.027], glow: [0.15, 0.095, 0.065], glowSize: 0.2, fog: 0.016, amb: 0.22, key: [1, 0.92, 0.82], keyDir: [0.45, 0.8, 0.35], fill: [0.34, 0.31, 0.3], fillDir: [-0.6, 0.3, -0.4], rim: [0.2, 0.12, 0.07], edge: [1, 0.38, 0.16], spec: 0.6, vig: 0.7 },
  { bg: [0.034, 0.029, 0.026], glow: [0.4, 0.17, 0.06], glowSize: 0.05, fog: 0.03, amb: 0.36, key: [0.95, 0.8, 0.62], keyDir: [0.3, 0.9, 0.3], fill: [0.3, 0.25, 0.22], fillDir: [-0.5, -0.3, 0.6], rim: [0.2, 0.11, 0.05], edge: [1, 0.42, 0.17], spec: 0.3, vig: 0.66 },
  { bg: [0.031, 0.028, 0.026], glow: [0.11, 0.075, 0.05], glowSize: 0.18, fog: 0.022, amb: 0.24, key: [1, 0.9, 0.78], keyDir: [0.4, 0.85, 0.3], fill: [0.3, 0.28, 0.28], fillDir: [-0.6, 0.3, -0.4], rim: [0.1, 0.08, 0.06], edge: [1, 0.42, 0.18], spec: 0.5, vig: 0.65 },
  { bg: [0.022, 0.019, 0.018], glow: [0.17, 0.08, 0.04], glowSize: 0.1, fog: 0.006, amb: 0.18, key: [1, 0.88, 0.7], keyDir: [0.5, 0.6, 0.6], fill: [0.3, 0.27, 0.28], fillDir: [-0.6, 0.2, -0.5], rim: [0.16, 0.11, 0.08], edge: [1, 0.74, 0.38], spec: 0.9, vig: 0.6 },
  { bg: [0.032, 0.026, 0.024], glow: [0.32, 0.13, 0.05], glowSize: 0.12, fog: 0.006, amb: 0.3, key: [1, 0.9, 0.78], keyDir: [0.4, 0.7, 0.6], fill: [0.34, 0.3, 0.3], fillDir: [-0.6, 0.2, -0.4], rim: [0.22, 0.13, 0.07], edge: [1, 0.5, 0.22], spec: 0.5, vig: 0.62 },
];
THEMES.forEach((th) => [th.keyDir, th.fillDir].forEach((d) => { const l = Math.hypot(...d); d.forEach((x, k) => { d[k] = x / l; }); }));

const bufA = new Float32Array(N * STRIDE);
const bufB = new Float32Array(N * STRIDE);
export const out = new Float32Array(N * STRIDE);

export function build(k, q, t, v) { B = bufA; FORM[k](q, t, v); return CAMS[k](q, t, v); }

export function frame(k, q, m, t, v) {
  B = bufA; FORM[k](q, t, v);
  const camA = CAMS[k](q, t, v);
  const glowA = anchors.glow.slice();
  if (m <= 0) { out.set(bufA); return { cam: camA, theme: THEMES[k], glow: glowA }; }
  const saved = { layers: anchors.layers.map((a) => a.slice()) };
  B = bufB; FORM[k + 1](0, t, v);
  const camB = CAMS[k + 1](0, t, v);
  anchors.layers = saved.layers;
  for (let i = 0; i < N; i++) {
    const ra = RND[i * 4], rb = RND[i * 4 + 1], rc = RND[i * 4 + 2];
    const tt = ease(clamp((m - ra * 0.35) / 0.65));
    const o = i * 16;
    for (let f = 0; f < 16; f++) out[o + f] = bufA[o + f] + (bufB[o + f] - bufA[o + f]) * tt;
    const arc = Math.sin(tt * PI);
    out[o + 1] += arc * (0.5 + rb * 3);
    out[o + 6] += arc * (rc - 0.5) * 3; out[o + 7] += arc * (rb - 0.5) * 3;
  }
  const me = ease(m);
  const mix3 = (a, b) => a.map((x, j) => x + (b[j] - x) * me);
  const up = mix3(camA.up, camB.up); const ul = Math.hypot(...up) || 1;
  const cam = { eye: mix3(camA.eye, camB.eye), target: mix3(camA.target, camB.target), up: up.map((x) => x / ul), fov: lerp(camA.fov, camB.fov, me) };
  const tA = THEMES[k], tB = THEMES[k + 1]; const theme = {};
  for (const key in tA) theme[key] = Array.isArray(tA[key]) ? mix3(tA[key], tB[key]) : lerp(tA[key], tB[key], me);
  return { cam, theme, glow: mix3(glowA, anchors.glow) };
}

import { env, clamp, lerp, smoothstep, pageTop } from '../core/env.js';
import { Spring, Spring2 } from '../core/spring.js';
import { onFrame } from '../core/ticker.js';

const PAPER = [0xED / 255, 0xEA / 255, 0xE3 / 255];
const INK = '#141413';
const MUTE = '#5E5B54';
const SIGNAL = '#FF4F1F';
const SIGNAL_INK = '#B83A10';
const SERIF = '"Instrument Serif", Georgia, serif';
const SANS = '"Roboto Flex", system-ui, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace';

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uSrc;
uniform sampler2D uRen;
uniform vec2 uRes;
uniform vec2 uPos;
uniform vec2 uHalf;
uniform float uRot;
uniform float uN;
uniform float uBevel;
uniform float uIntro;
uniform float uLine;
uniform float uTime;
uniform vec3 uPaper;

float sdf(vec2 p) {
  vec2 q = max(abs(p) / uHalf, vec2(1e-4));
  float v = pow(pow(q.x, uN) + pow(q.y, uN), 1.0 / uN);
  return (v - 1.0) * min(uHalf.x, uHalf.y);
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  vec2 px = vUv * uRes;
  vec2 d = px - uPos;
  float c = cos(uRot), s = sin(uRot);
  vec2 p = vec2(c * d.x + s * d.y, -s * d.x + c * d.y);
  float sd = sdf(p);

  float rows = uRes.y / uLine;
  float row = floor((uRes.y - px.y) / uLine);
  float start = row / rows * 0.55;
  float xp = clamp((uIntro - start) / 0.45, 0.0, 1.0);
  float shown = step(px.x / uRes.x, xp * 1.02);
  vec3 col = mix(uPaper, texture2D(uSrc, vUv).rgb, shown);

  float sh = (1.0 - smoothstep(0.0, uBevel * 2.4, sd)) * step(0.0, sd);
  col *= 1.0 - 0.17 * sh * sh;

  if (sd < 1.5) {
    vec2 g = vec2(sdf(p + vec2(1.0, 0.0)) - sdf(p - vec2(1.0, 0.0)), sdf(p + vec2(0.0, 1.0)) - sdf(p - vec2(0.0, 1.0)));
    g = normalize(g + 1e-6);
    vec2 gs = vec2(c * g.x - s * g.y, s * g.x + c * g.y);
    float t = clamp(-sd / max(uBevel, 1.0), 0.0, 1.0);
    float rim = pow(1.0 - t, 2.2);
    vec2 off = -gs * rim * uBevel * 0.95;
    vec3 ren;
    ren.r = texture2D(uRen, (px + off * 1.09) / uRes).r;
    ren.g = texture2D(uRen, (px + off) / uRes).g;
    ren.b = texture2D(uRen, (px + off * 0.91) / uRes).b;
    float lit = max(dot(gs, normalize(vec2(-0.55, 0.85))), 0.0);
    ren += pow(lit, 4.0) * rim * 0.5;
    ren *= 1.0 - rim * 0.11 * (1.0 - lit);
    float a = 1.0 - smoothstep(-1.0, 1.0, sd);
    col = mix(col, ren, a);
    col += (1.0 - smoothstep(0.0, 1.4, abs(sd + 0.7))) * 0.09 * step(0.5, uBevel);
  }
  col += (hash(px + fract(uTime) * 91.0) - 0.5) * 0.02;
  gl_FragColor = vec4(col, 1.0);
}`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}

const r = (v) => Math.round(v);

function makeLayout(ctx, W, H) {
  const mobile = W < 760;
  const m = clamp(W * 0.04, 16, 64);
  const barH = mobile ? 56 : 64;
  const L = { W, H, m, mobile };
  L.metaTop = barH + (mobile ? 30 : 52);
  L.metaLines = ['Senior Mobile Engineer', 'Flutter · iOS · Android', 'Dubai, UAE', 'AI rookie: infinite curiosity, finite credits'];
  L.metaSize = mobile ? 10.5 : 11.5;
  L.metaLH = mobile ? 18 : 20;

  const stSize = mobile ? 19 : clamp(W * 0.0175, 19, 26);
  ctx.font = `400 ${stSize}px ${SANS}`;
  const stW = mobile ? W - m * 2 : Math.min(430, W * 0.33);
  const stLines = wrap(ctx, 'Turning ideas into digital products, and making complicated things feel simple.', stW);
  const stLH = stSize * 1.36;
  L.statement = {
    size: stSize, lh: stLH, lines: stLines, w: stW,
    x: mobile ? m : W - m - stW,
    top: mobile ? L.metaTop + L.metaLines.length * L.metaLH + 22 : L.metaTop - 4,
  };
  L.statement.h = stLines.length * stLH;

  ctx.font = `400 100px ${SERIF}`;
  const wA = ctx.measureText('Ahmad').width;
  const wF = ctx.measureText('Faraz').width + 16;
  const maxW = W - m * 2 - (mobile ? 0 : 70);
  const fsW = (maxW / Math.max(wA, wF)) * 100;
  const bottomPad = mobile ? 108 : m * 0.9;
  const topLimit = mobile ? L.statement.top + L.statement.h + 30 : L.metaTop + L.metaLines.length * L.metaLH + 40;
  const fsH = (H - bottomPad - topLimit) / 1.5;
  const fs = Math.max(48, Math.min(fsW, fsH, 420));
  const b2 = H - bottomPad;
  const b1 = b2 - fs * 0.8;
  ctx.font = `400 ${fs}px ${SERIF}`;
  const nA = ctx.measureText('Ahmad').width;
  const nF = ctx.measureText('Faraz').width;
  const x = m - fs * 0.02;
  L.name = { fs, b1, b2, x, wA: nA, wF: nF, cap: fs * 0.7 };
  L.dot = { size: fs * 0.105, x: x + nF + fs * 0.035, y: b2 - fs * 0.105 };
  L.nameBox = { x, y: b1 - fs * 0.72, w: Math.max(nA, nF + fs * 0.16), h: b2 - b1 + fs * 0.74 };
  L.lensHome = { x: x + nA * 0.42, y: b1 - fs * 0.3 };
  return L;
}

function wrap(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function tracked(ctx, str, x, y, tracking, stroke = false) {
  if (!tracking) { stroke ? ctx.strokeText(str, x, y) : ctx.fillText(str, x, y); return; }
  for (let i = 0; i < str.length; i++) {
    const cx = x + ctx.measureText(str.slice(0, i)).width + i * tracking;
    stroke ? ctx.strokeText(str[i], cx, y) : ctx.fillText(str[i], cx, y);
  }
}

function squircle(ctx, x, y, w, h, n = 4.6) {
  const cx = x + w / 2; const cy = y + h / 2;
  ctx.beginPath();
  for (let i = 0; i <= 96; i++) {
    const t = (i / 96) * Math.PI * 2;
    const c = Math.cos(t); const s = Math.sin(t);
    const px = cx + (w / 2) * Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
    const py = cy + (h / 2) * Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath();
}

function drawRender(ctx, L) {
  const { W, H } = L;
  ctx.fillStyle = '#EDEAE3';
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = MUTE;
  ctx.font = `500 ${L.metaSize}px ${MONO}`;
  L.metaLines.forEach((t, i) => tracked(ctx, t.toUpperCase(), L.m, L.metaTop + L.metaSize + i * L.metaLH, L.metaSize * 0.1));

  const st = L.statement;
  ctx.fillStyle = INK;
  ctx.font = `400 ${st.size}px ${SANS}`;
  st.lines.forEach((t, i) => ctx.fillText(t, st.x, st.top + st.size + i * st.lh));

  const n = L.name;
  ctx.fillStyle = INK;
  ctx.font = `400 ${n.fs}px ${SERIF}`;
  tracked(ctx, 'Ahmad', n.x, n.b1, 0);
  tracked(ctx, 'Faraz', n.x, n.b2, 0);
  ctx.fillStyle = SIGNAL;
  squircle(ctx, L.dot.x, L.dot.y, L.dot.size, L.dot.size);
  ctx.fill();
}

const KW = /\b(import|class|extends|const|final|return|super|true|false|extension|on|this|override)\b/;

function codeLines(L) {
  const s = L.statement;
  return [
    "// lib/ahmad_faraz.dart: you're reading the source.",
    "import 'package:flutter/material.dart';",
    '',
    'class AhmadFaraz extends StatelessWidget {',
    '  const AhmadFaraz({super.key});',
    '',
    "  final role = 'Senior Mobile Engineer';",
    "  final stack = ['Flutter', 'iOS', 'Android'];",
    "  final based = 'Dubai, UAE';",
    '  final curiosity = double.infinity;',
    '  final credits = 0x1F; // finite',
    '',
    '  @override',
    '  Widget build(BuildContext context) {',
    '    return Scaffold(',
    '      body: Stack(children: [',
    `        Positioned(left: ${r(L.m)}, top: ${r(L.metaTop)},`,
    '          child: Meta(role, stack, based)),',
    `        Positioned(left: ${r(s.x)}, top: ${r(s.top)},`,
    `          width: ${r(s.w)}, child: Text(`,
    "            'Turning ideas into digital products, '",
    "            'and making complicated things feel simple.',",
    '            style: Type.body)),',
    `        Positioned(left: ${r(L.name.x)}, bottom: ${r(L.H - L.name.b2)},`,
    "          child: Text('Ahmad\\nFaraz',",
    `            style: Type.display.copyWith(fontSize: ${r(L.name.fs)}))),`,
    '        const Squircle(n: 4.6, color: Signal.orange),',
    '      ]),',
    '    );',
    '  }',
    '}',
    '',
    'class ReleaseNotes {',
    '  // forever a work in progress,',
    '  // just with increasingly better release notes.',
    '  final better = true;',
    '}',
    '',
    'extension Lens on Widget {',
    '  Widget compile() => this; // move the lens',
    '}',
    '',
  ];
}

function drawCode(ctx, L) {
  const size = L.mobile ? 10.5 : 12.5;
  const lh = Math.round(size * 1.62);
  ctx.font = `400 ${size}px ${MONO}`;
  const cw = ctx.measureText('M').width;
  const lines = codeLines(L);
  const x0 = L.m + (L.mobile ? 22 : 34);
  const re = /(\/\/.*$)|('(?:[^'\\]|\\.)*')|(@\w+)|(\b[A-Za-z_]\w*\b)|(0x[0-9A-F]+|\d+)/g;
  let y = (L.mobile ? 56 : 64) + 22;
  let ln = 1;
  ctx.textBaseline = 'alphabetic';
  while (y < L.H + lh) {
    for (const line of lines) {
      if (y > L.H + lh) break;
      ctx.fillStyle = 'rgba(20,20,19,.22)';
      ctx.font = `400 ${size}px ${MONO}`;
      const lnStr = String(ln);
      ctx.fillText(lnStr, x0 - 12 - lnStr.length * cw, y);
      let last = 0; let m;
      re.lastIndex = 0;
      while ((m = re.exec(line))) {
        if (m.index > last) { ctx.fillStyle = 'rgba(20,20,19,.36)'; ctx.fillText(line.slice(last, m.index), x0 + last * cw, y); }
        let style = 'rgba(20,20,19,.36)';
        if (m[1]) style = 'rgba(20,20,19,.26)';
        else if (m[2]) style = 'rgba(184,58,16,.62)';
        else if (m[3]) style = 'rgba(25,140,155,.7)';
        else if (m[4] && KW.test(m[4])) style = 'rgba(20,20,19,.62)';
        else if (m[4] && /^[A-Z]/.test(m[4])) style = 'rgba(20,20,19,.5)';
        else if (m[5]) style = 'rgba(25,140,155,.7)';
        ctx.fillStyle = style;
        ctx.fillText(m[0], x0 + m.index * cw, y);
        last = m.index + m[0].length;
      }
      if (last < line.length) { ctx.fillStyle = 'rgba(20,20,19,.36)'; ctx.fillText(line.slice(last), x0 + last * cw, y); }
      y += lh; ln++;
    }
  }
  return lh;
}

function tag(ctx, text, x, y, color = SIGNAL_INK) {
  ctx.font = `500 10px ${MONO}`;
  const w = ctx.measureText(text).width + 10;
  ctx.fillStyle = '#EDEAE3';
  ctx.fillRect(x, y - 13, w, 15);
  ctx.fillStyle = color;
  ctx.fillText(text, x + 5, y - 2);
}

function box(ctx, x, y, w, h) {
  ctx.save();
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = 'rgba(184,58,16,.75)';
  ctx.lineWidth = 1;
  ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w), Math.round(h));
  ctx.restore();
}

function drawSource(ctx, L) {
  const { W, H, m } = L;
  ctx.fillStyle = '#EDEAE3';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(20,20,19,.05)';
  ctx.lineWidth = 1;
  const cols = L.mobile ? 4 : 12;
  const colW = (W - m * 2) / cols;
  for (let i = 0; i <= cols; i++) {
    const x = Math.round(m + i * colW) + 0.5;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }

  const lh = drawCode(ctx, L);

  ctx.save();
  ctx.setLineDash([2, 4]);
  ctx.strokeStyle = 'rgba(184,58,16,.45)';
  [m, W - m].forEach((x) => { ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, H); ctx.stroke(); });
  ctx.restore();
  tag(ctx, `EdgeInsets.all(${r(m)})`, m + 6, (L.mobile ? 56 : 64) + 14);

  const metaH = L.metaLines.length * L.metaLH;
  ctx.font = `500 ${L.metaSize}px ${MONO}`;
  const metaW = Math.max(...L.metaLines.map((t) => ctx.measureText(t.toUpperCase()).width + t.length * L.metaSize * 0.1));
  box(ctx, L.m - 4, L.metaTop - 4, metaW + 8, metaH + 6);
  tag(ctx, 'Column(Text × 4)', L.m - 4, L.metaTop - 7);

  const st = L.statement;
  box(ctx, st.x - 4, st.top - 2, st.w + 8, st.h + 8);
  tag(ctx, `Text(maxWidth: ${r(st.w)})`, st.x - 4, st.top - 5);
  ctx.save();
  ctx.font = `400 ${st.size}px ${SANS}`;
  ctx.strokeStyle = 'rgba(20,20,19,.32)';
  ctx.lineWidth = 0.8;
  st.lines.forEach((t, i) => ctx.strokeText(t, st.x, st.top + st.size + i * st.lh));
  ctx.restore();

  const n = L.name;
  const nb = L.nameBox;
  ctx.save();
  ctx.font = `400 ${n.fs}px ${SERIF}`;
  ctx.strokeStyle = 'rgba(20,20,19,.5)';
  ctx.lineWidth = Math.max(1, n.fs / 260);
  ctx.strokeText('Ahmad', n.x, n.b1);
  ctx.strokeText('Faraz', n.x, n.b2);
  ctx.restore();
  [n.b1, n.b2].forEach((b, i) => {
    ctx.strokeStyle = 'rgba(255,79,31,.85)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(nb.x - 10, Math.round(b) + 0.5); ctx.lineTo(nb.x + nb.w + 14, Math.round(b) + 0.5); ctx.stroke();
    ctx.save();
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = 'rgba(25,140,155,.6)';
    const cap = Math.round(b - n.cap) + 0.5;
    ctx.beginPath(); ctx.moveTo(nb.x - 10, cap); ctx.lineTo(nb.x + nb.w + 14, cap); ctx.stroke();
    ctx.restore();
    if (!L.mobile) tag(ctx, i ? 'baseline' : 'capHeight · baseline', nb.x + nb.w + 18, b + 4, SIGNAL_INK);
  });
  box(ctx, nb.x - 6, nb.y, nb.w + 12, nb.h);
  tag(ctx, `Text('Ahmad\\nFaraz', fontSize: ${r(n.fs)})`, nb.x - 6, nb.y - 3);
  tag(ctx, `${r(nb.w + 12)} × ${r(nb.h)}`, nb.x + nb.w - 70, nb.y + nb.h + 16);

  const d = L.dot;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,79,31,.9)';
  ctx.lineWidth = 1;
  squircle(ctx, d.x, d.y, d.size, d.size);
  ctx.stroke();
  ctx.restore();
  return lh;
}

export function initCompile(section) {
  const canvas = section.querySelector('.compile__gl');
  const buildBtn = section.querySelector('[data-build]');
  const buildLabel = section.querySelector('[data-build-label]');
  const hint = section.querySelector('[data-hint]');
  let gl;
  try {
    gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  } catch { gl = null; }
  if (!gl) return null;

  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compileShader(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compileShader(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) {
    console.warn('Lens shader failed, showing the static hero instead.', e);
    return null;
  }
  gl.useProgram(prog);
  let software = false;
  try {
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
    software = /swiftshader|llvmpipe|software|basic render/i.test(name);
  } catch { /* renderer info unavailable */ }
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  ['uSrc', 'uRen', 'uRes', 'uPos', 'uHalf', 'uRot', 'uN', 'uBevel', 'uIntro', 'uLine', 'uTime', 'uPaper'].forEach((k) => { U[k] = gl.getUniformLocation(prog, k); });
  gl.uniform1i(U.uSrc, 0);
  gl.uniform1i(U.uRen, 1);
  gl.uniform3fv(U.uPaper, PAPER);

  const texSrc = gl.createTexture();
  const texRen = gl.createTexture();
  [texSrc, texRen].forEach((t) => {
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  });
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

  const off = document.createElement('canvas');
  const octx = off.getContext('2d');

  let W = 0; let H = 0; let dpr = software ? 1 : env.dpr; let L = null; let lineH = 20;
  let ready = false;
  let visible = true;
  let top = 0; let range = 1;

  const pos = new Spring2(0, 0, { stiffness: 210, damping: 23 });
  const size = new Spring(0, { stiffness: 150, damping: 12 });
  const build = new Spring(0, { stiffness: 46, damping: 13 });
  const tilt = new Spring(0, { stiffness: 120, damping: 14 });
  const shape = new Spring(4.6, { stiffness: 90, damping: 14 });
  let intro = env.reduced ? 1 : 0;
  let introStart = 0;
  let lastMove = -1e9;
  let target = null;
  let built = false;
  let slowFrames = 0; let frameCount = 0; let wasExpanded = false;

  function measure() {
    top = pageTop(section);
    range = Math.max(1, section.offsetHeight - window.innerHeight);
  }

  function rebuild() {
    const rect = canvas.getBoundingClientRect();
    W = Math.max(1, Math.round(rect.width));
    H = Math.max(1, Math.round(rect.height));
    const maxPx = 4.2e6;
    dpr = Math.min(dpr, Math.sqrt(maxPx / (W * H)));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    off.width = canvas.width; off.height = canvas.height;
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    L = makeLayout(octx, W, H);
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lineH = drawSource(octx, L);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texSrc);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, off);
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawRender(octx, L);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texRen);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, off);
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (!ready) pos.set(L.lensHome.x, L.lensHome.y);
    measure();
  }

  const baseR = () => (L.mobile ? Math.min(W * 0.3, 132) : clamp(Math.min(W, H) * 0.17, 96, 172));

  function setBuilt(v) {
    built = v;
    build.target = v ? 1 : 0;
    buildLabel.textContent = v ? 'View source' : 'Build';
    buildBtn.setAttribute('aria-pressed', String(v));
    if (v) {
      hint.classList.remove('is-gone');
      hint.textContent = 'Built. That was the source underneath. Scroll on.';
    } else {
      hint.innerHTML = '<span>Move the lens to compile. Scroll or Build for the rest.</span>';
    }
  }

  buildBtn.addEventListener('click', () => setBuilt(!built));

  const toLocal = (e) => { const b = canvas.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  section.addEventListener('pointermove', (e) => {
    if (e.target.closest('.compile__ui, a, button')) return;
    target = toLocal(e);
    lastMove = performance.now();
    if (!hint.classList.contains('is-gone') && !built) setTimeout(() => hint.classList.add('is-gone'), 2200);
  }, { passive: true });
  section.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.compile__ui, a, button')) return;
    target = toLocal(e);
    lastMove = performance.now();
  }, { passive: true });
  canvas.addEventListener('click', (e) => {
    if (e.pointerType === 'touch' || env.coarse) return;
    setBuilt(!built);
  });
  canvas.style.cursor = 'none';

  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { rootMargin: '100px' });
  io.observe(section);

  let resizeT;
  window.addEventListener('resize', () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => { if (ready) { dpr = Math.min(dpr, env.dpr); rebuild(); } }, 160);
  });

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    document.documentElement.classList.remove('webgl');
    ready = false;
  });

  function start() {
    rebuild();
    ready = true;
    document.documentElement.classList.add('webgl');
    introStart = performance.now();
    window.__lensStart = Math.round(introStart);
    if (env.reduced) { size.set(1); intro = 1; }
  }

  const fontsReady = Promise.all([
    document.fonts.load(`400 100px ${SERIF}`),
    document.fonts.load(`400 20px ${SANS}`),
    document.fonts.load(`500 12px ${MONO}`),
    document.fonts.load(`400 12px ${MONO}`),
  ]).catch(() => {});
  Promise.race([fontsReady, new Promise((res) => setTimeout(res, 1200))]).then(start);
  fontsReady.then(() => { if (ready) rebuild(); });

  onFrame((dt, t) => {
    if (!ready || !visible) return;
    const now = performance.now();
    const p = clamp((env.scrollY - top) / range);
    if (p >= 1) return;

    if (intro < 1) intro = clamp((now - introStart) / 1100 / env.timeDilation);
    if (!env.reduced && now - introStart > 520 * env.timeDilation) size.target = 1;
    size.step(dt);
    build.step(dt);
    shape.target = env.platform === 'android' ? 2.0 : 4.6;
    shape.step(dt);

    const idle = now - lastMove > 2400 || !target;
    let tx; let ty;
    if (idle && !env.reduced) {
      const nb = L.nameBox;
      const k = t * 0.32;
      tx = nb.x + nb.w * (0.45 + 0.33 * Math.sin(k * 1.13));
      ty = nb.y + nb.h * (0.48 + 0.26 * Math.sin(k * 1.71 + 1.2));
    } else if (target) {
      tx = target.x; ty = target.y;
    } else {
      tx = L.lensHome.x; ty = L.lensHome.y;
    }
    pos.to(tx, ty);
    pos.step(dt);

    const scrollExpand = smoothstep(0.06, 0.62, p);
    const isEx = scrollExpand > 0.6 && !built;
    if (isEx !== wasExpanded) { wasExpanded = isEx; section.classList.toggle('is-expanded', isEx); }
    const ex = Math.max(clamp(build.value, 0, 1.2), scrollExpand);
    const e = clamp(ex);
    const ee = Math.pow(e, 1.7);
    const vx = pos.x.velocity; const vy = pos.y.velocity;
    const kx = Math.min(Math.abs(vx) / 2600, 0.34) * (1 - e);
    const ky = Math.min(Math.abs(vy) / 2600, 0.34) * (1 - e);
    const sx = (1 + kx) / Math.sqrt(1 + ky * 0.8);
    const sy = (1 + ky) / Math.sqrt(1 + kx * 0.8);
    tilt.target = clamp(vx * 0.00009, -0.16, 0.16) * (1 - e);
    tilt.step(dt);

    const R0 = baseR() * Math.max(0, size.value);
    const Rfull = Math.hypot(W, H) * 0.66;
    const R = lerp(R0, Rfull, ee);
    const cx = lerp(pos.x.value, W / 2, smoothstep(0, 0.8, e));
    const cy = lerp(pos.y.value, H / 2, smoothstep(0, 0.8, e));
    const bevel = (L.mobile ? 16 : 24) * (1 - smoothstep(0.3, 1, e));

    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform2f(U.uPos, cx * dpr, (H - cy) * dpr);
    gl.uniform2f(U.uHalf, Math.max(1, R * sx * dpr), Math.max(1, R * sy * dpr));
    gl.uniform1f(U.uRot, tilt.value);
    gl.uniform1f(U.uN, shape.value);
    gl.uniform1f(U.uBevel, bevel * dpr);
    gl.uniform1f(U.uIntro, intro);
    gl.uniform1f(U.uLine, lineH * dpr);
    gl.uniform1f(U.uTime, t);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    frameCount++;
    if (dt * env.timeDilation > 0.026) slowFrames++;
    if (frameCount === 120) {
      if (slowFrames > 50 && dpr > 0.6) { dpr = Math.max(0.6, dpr - (dpr > 1 ? 0.5 : 0.2)); rebuild(); }
      frameCount = 0; slowFrames = 0;
    }
  });

  return {
    restart() {
      setBuilt(false);
      build.set(0);
      size.set(0);
      intro = env.reduced ? 1 : 0;
      introStart = performance.now();
      target = null;
      lastMove = -1e9;
      if (env.reduced) size.set(1);
    },
    measure,
  };
}

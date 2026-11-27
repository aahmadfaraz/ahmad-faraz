const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec3 iPos;
layout(location=3) in vec3 iScale;
layout(location=4) in vec3 iRot;
layout(location=5) in vec4 iColor;
layout(location=6) in vec3 iMat;
layout(location=7) in vec4 iUV;
uniform mat4 uVP;
out vec3 vWorld; out vec3 vN; out vec3 vLocal; out vec3 vScale; out vec4 vColor; out vec3 vMat; out vec2 vUV; out float vFront;
void main() {
  vec3 c = cos(iRot), s = sin(iRot);
  mat3 Rx = mat3(1., 0., 0., 0., c.x, s.x, 0., -s.x, c.x);
  mat3 Ry = mat3(c.y, 0., -s.y, 0., 1., 0., s.y, 0., c.y);
  mat3 Rz = mat3(c.z, s.z, 0., -s.z, c.z, 0., 0., 0., 1.);
  mat3 R = Rz * Ry * Rx;
  vec3 w = R * (aPos * iScale) + iPos;
  vWorld = w; vN = R * aNormal; vLocal = aPos; vScale = iScale; vColor = iColor; vMat = iMat;
  vUV = iUV.xy + vec2(aPos.x + .5, .5 - aPos.y) * iUV.zw;
  vFront = aNormal.z;
  gl_Position = uVP * vec4(w, 1.);
}`;

const FS = `#version 300 es
precision highp float;
in vec3 vWorld; in vec3 vN; in vec3 vLocal; in vec3 vScale; in vec4 vColor; in vec3 vMat; in vec2 vUV; in float vFront;
uniform vec3 uEye, uBg, uKey, uFill, uRim, uEdgeCol, uKeyDir, uFillDir;
uniform float uAmb, uFog, uSpec;
uniform sampler2D uTex1, uTex2;
out vec4 o;
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(uEye - vWorld);
  vec3 base = vColor.rgb;
  float dk = max(dot(N, uKeyDir), 0.);
  float df = max(dot(N, uFillDir), 0.);
  float sp = pow(max(dot(N, normalize(uKeyDir + V)), 0.), 40.) * uSpec;
  float rim = pow(1. - max(dot(N, V), 0.), 3.);
  vec3 col = base * (uAmb + dk * uKey + df * uFill) + sp * uKey + rim * uRim + base * vColor.a;
  float front = step(.5, vFront);
  vec3 t1 = texture(uTex1, vUV).rgb;
  vec3 t2 = texture(uTex2, vUV).rgb;
  float w1 = vMat.x * front, w2 = vMat.y * front;
  float ws = clamp(w1 + w2, 0., 1.);
  vec3 scr = (t1 * w1 + t2 * w2) / max(w1 + w2, 1e-4);
  col = mix(col, scr * (.9 + .1 * dk) + sp * .3, ws);
  vec3 d = (.5 - abs(vLocal)) * vScale;
  float m1 = min(d.x, min(d.y, d.z));
  float m3 = max(d.x, max(d.y, d.z));
  float m2 = d.x + d.y + d.z - m1 - m3;
  float aa = fwidth(m2);
  float edge = 1. - smoothstep(.004, .016 + aa * 1.5, m2);
  vec3 ec = vMat.z < 0. ? base * 1.4 + .08 : uEdgeCol;
  col += ec * edge * abs(vMat.z);
  float f = 1. - exp(-pow(length(vWorld - uEye) * uFog, 1.6));
  o = vec4(mix(col, uBg, clamp(f, 0., 1.)), 1.);
}`;

const BG_VS = `#version 300 es
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2. - 1., 1., 1.); }`;

const BG_FS = `#version 300 es
precision highp float;
uniform vec3 uBg, uGlow; uniform vec2 uRes, uGlowPos; uniform float uGlowSize, uVig;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = (uv - uGlowPos) * vec2(uRes.x / uRes.y, 1.);
  vec3 c = mix(uBg, uGlow, exp(-dot(p, p) / uGlowSize));
  float v = smoothstep(1.2, .3, length((uv - .5) * vec2(1., .92)) * 1.35);
  o = vec4(c * mix(uVig, 1., v), 1.);
}`;

function compile(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name] = gl.getUniformLocation(p, info.name); }
  return { p, u };
}

function cube() {
  const faces = [
    [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
  ];
  const v = []; const idx = [];
  faces.forEach(([n, u, w], f) => {
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      v.push(n[0] * .5 + u[0] * a * .5 + w[0] * b * .5, n[1] * .5 + u[1] * a * .5 + w[1] * b * .5, n[2] * .5 + u[2] * a * .5 + w[2] * b * .5, ...n);
    }
    const o = f * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  return { v: new Float32Array(v), i: new Uint16Array(idx) };
}

export function createRenderer(canvas, N, uv) {
  let gl;
  try { gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); } catch { gl = null; }
  if (!gl) return null;
  let prog, bg;
  try { prog = compile(gl, VS, FS); bg = compile(gl, BG_VS, BG_FS); } catch (e) { console.warn(e); return null; }

  let software = false;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const r = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
    software = /swiftshader|llvmpipe|software/i.test(r);
  } catch {}

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const g = cube();
  const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, g.v, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.i, gl.STATIC_DRAW);

  const db = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, db); gl.bufferData(gl.ARRAY_BUFFER, N * 64, gl.DYNAMIC_DRAW);
  [[2, 3, 0], [3, 3, 12], [4, 3, 24], [5, 4, 36], [6, 3, 52]].forEach(([loc, size, off]) => {
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 64, off); gl.vertexAttribDivisor(loc, 1);
  });
  const ub = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ub); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(7); gl.vertexAttribPointer(7, 4, gl.FLOAT, false, 16, 0); gl.vertexAttribDivisor(7, 1);
  gl.bindVertexArray(null);
  const bgVao = gl.createVertexArray();

  const tex = [0, 1].map(() => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([14, 14, 15, 255]));
    return t;
  });
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');

  function setTexture(slot, source) {
    gl.bindTexture(gl.TEXTURE_2D, tex[slot]);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }

  function resize(w, h, dpr) {
    const W = Math.max(1, Math.round(w * dpr)); const H = Math.max(1, Math.round(h * dpr));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  }

  function draw(inst, VP, eye, th) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.useProgram(bg.p);
    gl.uniform3fv(bg.u.uBg, th.bg); gl.uniform3fv(bg.u.uGlow, th.glow);
    gl.uniform2f(bg.u.uRes, canvas.width, canvas.height); gl.uniform2fv(bg.u.uGlowPos, th.glowPos);
    gl.uniform1f(bg.u.uGlowSize, th.glowSize); gl.uniform1f(bg.u.uVig, th.vig);
    gl.bindVertexArray(bgVao); gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(prog.p);
    const u = prog.u;
    gl.uniformMatrix4fv(u.uVP, false, VP);
    gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uBg, th.bg);
    gl.uniform3fv(u.uKey, th.key); gl.uniform3fv(u.uFill, th.fill); gl.uniform3fv(u.uRim, th.rim); gl.uniform3fv(u.uEdgeCol, th.edge);
    gl.uniform3fv(u.uKeyDir, th.keyDir); gl.uniform3fv(u.uFillDir, th.fillDir);
    gl.uniform1f(u.uAmb, th.amb); gl.uniform1f(u.uFog, th.fog); gl.uniform1f(u.uSpec, th.spec);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[0]); gl.uniform1i(u.uTex1, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[1]); gl.uniform1i(u.uTex2, 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, db); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst);
    gl.bindVertexArray(vao);
    gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, N);
    gl.bindVertexArray(null);
  }

  return { gl, software, setTexture, resize, draw };
}

export function perspective(out, fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2); const nf = 1 / (near - far);
  out.fill(0); out[0] = f / aspect; out[5] = f; out[10] = (far + near) * nf; out[11] = -1; out[14] = 2 * far * near * nf;
  return out;
}

export function lookAt(out, e, c, up) {
  let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2];
  let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
  let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
  l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
  out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
  out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
  out[12] = -(xx * e[0] + xy * e[1] + xz * e[2]);
  out[13] = -(yx * e[0] + yy * e[1] + yz * e[2]);
  out[14] = -(zx * e[0] + zy * e[1] + zz * e[2]);
  out[15] = 1;
  return out;
}

export function multiply(out, a, b) {
  for (let i = 0; i < 4; i++) {
    const b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
    out[i * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[i * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[i * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[i * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

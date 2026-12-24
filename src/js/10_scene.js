// =====================================================================
//  Scene, physically based materials, procedural textures, sky, particles
// =====================================================================
const wrap = $('wrap');
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
// a few old GPU drivers lack screen-space derivatives; without this every lit surface would fail to compile
if (!renderer.capabilities.isWebGL2 && !renderer.getContext().getExtension('OES_standard_derivatives')) {
  const C = THREE.ShaderChunk;
  C.lights_physical_fragment = C.lights_physical_fragment.replace(/vec3 dxy = max\([^;]*;/, 'vec3 dxy = vec3( 0.0 );');
  C.normalmap_pars_fragment = C.normalmap_pars_fragment.replace(/(vec3 perturbNormal2Arb\([^)]*\) \{)[\s\S]*?\n\t\}/, '$1 return surf_norm; }');
}
renderer.setClearColor(0x1b0f22);
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, 9 / 16, 0.1, 600);
let VIEW_W = 360, VIEW_H = 640;

// hex (as seen on screen) -> linear colour for lighting maths
function lin(hex) { return new THREE.Color(hex).convertSRGBToLinear(); }

// ---------------------------------------------------------------- canvas helpers
function cvs(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function ctex(c, rep, data) {
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  if (!data) t.encoding = THREE.sRGBEncoding;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}
// tileable value noise, 0..1
const _nz = {};
function noiseMap(N, f0, oct, seed = 1) {
  const k = `${N}|${f0}|${oct}|${seed}`; if (_nz[k]) return _nz[k];
  const out = new Float32Array(N * N); let amp = 1, sum = 0, f = f0, sd = seed * 7919;
  const rnd = () => { sd = (sd * 16807 + 11) % 2147483647; return sd / 2147483647; };
  for (let o = 0; o < oct && f <= N; o++) {
    const g = new Float32Array(f * f); for (let i = 0; i < g.length; i++) g[i] = rnd();
    for (let y = 0; y < N; y++) {
      const fy = y / N * f, y0 = fy | 0, y1 = (y0 + 1) % f, ty = smooth(fy - y0);
      for (let x = 0; x < N; x++) {
        const fx = x / N * f, x0 = fx | 0, x1 = (x0 + 1) % f, tx = smooth(fx - x0);
        out[y * N + x] += amp * lerp(lerp(g[y0 * f + x0], g[y0 * f + x1], tx), lerp(g[y1 * f + x0], g[y1 * f + x1], tx), ty);
      }
    }
    sum += amp; amp *= 0.55; f *= 2;
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return (_nz[k] = out);
}
// multiply a canvas by noise so that flat colours look weathered
function weather(x, W, H, noise, N, amt, grain = 0) {
  const id = x.getImageData(0, 0, W, H), d = id.data;
  for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) {
    const p = (y * W + i) * 4, m = 1 + (noise[((y * N / H) | 0) * N + ((i * N / W) | 0)] - 0.5) * 2 * amt + (grain ? (Math.random() - 0.5) * grain : 0);
    d[p] *= m; d[p + 1] *= m; d[p + 2] *= m;
  }
  x.putImageData(id, 0, 0);
}
// height canvas (grey) -> tangent-space normal map
function normalTex(c, strength, rep) {
  const W = c.width, H = c.height, s = c.getContext('2d').getImageData(0, 0, W, H).data;
  const [o, ox] = cvs(W, H), id = ox.createImageData(W, H), d = id.data;
  for (let y = 0; y < H; y++) {
    const yu = ((y + H - 1) % H) * W, yd = ((y + 1) % H) * W, y0 = y * W;
    for (let i = 0; i < W; i++) {
      const l = (i + W - 1) % W, r = (i + 1) % W;
      const nx = (s[(y0 + l) * 4] - s[(y0 + r) * 4]) / 255 * strength, ny = (s[(yd + i) * 4] - s[(yu + i) * 4]) / 255 * strength;
      const q = 1 / Math.sqrt(nx * nx + ny * ny + 1), p = (y0 + i) * 4;
      d[p] = (nx * q * 0.5 + 0.5) * 255; d[p + 1] = (ny * q * 0.5 + 0.5) * 255; d[p + 2] = (q * 0.5 + 0.5) * 255; d[p + 3] = 255;
    }
  }
  ox.putImageData(id, 0, 0);
  return ctex(o, rep, true);
}

// ---------------------------------------------------------------- materials
const _mat = {};
function std(o) {
  const p = Object.assign({ roughness: 0.8, metalness: 0 }, o); if (typeof p.color === 'number') p.color = lin(p.color);
  return new THREE.MeshStandardMaterial(p);
}
// painted / matte surface; bright cartoon colours are toned down a little
function TM(color, extra) {
  const k = 't' + color + (extra ? JSON.stringify(extra) : '');
  if (_mat[k]) return _mat[k];
  const c = new THREE.Color(color), h = {}; c.getHSL(h); c.setHSL(h.h, h.s * 0.78, h.l * 0.94);
  return (_mat[k] = std(Object.assign({ roughness: 0.72 }, extra || {}, { color: c.convertSRGBToLinear() })));
}
// bare or painted metal
function MT(color, rough = 0.4, metal = 0.85) { const k = `m${color}|${rough}|${metal}`; return _mat[k] || (_mat[k] = std({ color, roughness: rough, metalness: metal })); }
// self-lit colour, not affected by lights (lamps, neon, far skyline)
function BM(color, extra) {
  const k = 'b' + color + (extra ? JSON.stringify(extra) : '');
  return _mat[k] || (_mat[k] = new THREE.MeshBasicMaterial(Object.assign({ toneMapped: false }, extra || {}, { color: lin(color) })));
}
// textured families. userData.tile: texture coordinates are in metres
let WOOD = null, FABRIC = null;
function woodMat(color, rough = 0.55) {
  const k = `w${color}|${rough}`; if (_mat[k]) return _mat[k];
  if (!WOOD) WOOD = woodTextures();
  const m = _mat[k] = std({ color, map: WOOD.map, normalMap: WOOD.normal, roughness: rough }); m.normalScale.set(0.5, 0.5); m.userData.tile = true; return m;
}
function fabricMat(color, extra) {
  const k = 'f' + color + (extra ? JSON.stringify(extra) : ''); if (_mat[k]) return _mat[k];
  if (!FABRIC) FABRIC = fabricTextures();
  const c = new THREE.Color(color), h = {}; c.getHSL(h); c.setHSL(h.h, h.s * 0.75, h.l * 0.95);
  const m = _mat[k] = std(Object.assign({ map: FABRIC.map, normalMap: FABRIC.normal, roughness: 0.95 }, extra || {}, { color: c.convertSRGBToLinear() })); m.userData.tile = true; m.envMapIntensity = 0.6; return m;
}

const _geo = {};
function tboxGeo(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < u.count; i++) { const q = dims[i >> 2]; u.setXY(i, u.getX(i) * q[0], u.getY(i) * q[1]); }
  return g;
}
const G = {
  box(w, h, d) { const k = `b${w}|${h}|${d}`; return _geo[k] || (_geo[k] = new THREE.BoxGeometry(w, h, d)); },
  // box with texture coordinates in metres
  tbox(w, h, d) { const k = `B${w}|${h}|${d}`; return _geo[k] || (_geo[k] = tboxGeo(w, h, d)); },
  sph(r, a = 16, b = 12) { const k = `s${r}|${a}|${b}`; return _geo[k] || (_geo[k] = new THREE.SphereGeometry(r, a, b)); },
  cyl(rt, rb, h, s = 12, open) { const k = `c${rt}|${rb}|${h}|${s}|${open}`; return _geo[k] || (_geo[k] = new THREE.CylinderGeometry(rt, rb, h, s, 1, !!open)); },
  cone(r, h, s = 10) { const k = `k${r}|${h}|${s}`; return _geo[k] || (_geo[k] = new THREE.ConeGeometry(r, h, s)); },
  tor(r, t, a = 10, b = 28) { const k = `t${r}|${t}|${a}|${b}`; return _geo[k] || (_geo[k] = new THREE.TorusGeometry(r, t, a, b)); },
  plane(w, h) { const k = `p${w}|${h}`; return _geo[k] || (_geo[k] = new THREE.PlaneGeometry(w, h)); },
  // smooth solid of revolution from [radius, height] pairs
  lathe(id, pts, s = 16) { const k = `l${id}|${s}`; return _geo[k] || (_geo[k] = new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(p => new THREE.Vector2(Math.max(0.0001, p[0]), p[1]))).getPoints(pts.length * 3), s)); }
};
function mesh(geo, mat, x, y, z, parent) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0);
  if (parent) parent.add(m); return m;
}
function box(w, h, d, mat, x, y, z, parent) { return mesh(mat.userData && mat.userData.tile ? G.tbox(w, h, d) : G.box(w, h, d), mat, x, y, z, parent); }

// ---------------------------------------------------------------- procedural surface textures
const TEX = {};
// each returns { map, normal, rough }
function brickTextures() {
  const S = 1024, rows = 32, bh = S / rows, bw = 128;
  const [c, x] = cvs(S, S), [hc, hx] = cvs(S, S), [rc, rx] = cvs(256, 256);
  x.fillStyle = '#a99a88'; x.fillRect(0, 0, S, S); hx.fillStyle = '#4a4a4a'; hx.fillRect(0, 0, S, S);
  const cols = [[132, 76, 60], [120, 68, 56], [142, 86, 68], [110, 64, 54], [150, 96, 76], [126, 76, 64], [136, 82, 62], [98, 62, 56], [158, 108, 88]];
  for (let r = 0; r < rows; r++) for (let i = -1; i < 9; i++) {
    const X = i * bw + (r % 2) * bw / 2, Y = r * bh, seed = Math.sin((((i + 8) % 8) + 1) * 91.7 + r * 47.3) * 43758.5453, q = seed - Math.floor(seed);
    const col = cols[(q * cols.length) | 0], j = 1 + (((q * 97) % 1) - 0.5) * 0.24, o = ((q * 31) % 1) * 1.6, o2 = ((q * 57) % 1) * 1.6;
    const draw = (cx, fill) => { cx.fillStyle = fill; const l = X + 3 + o, t = Y + 3 + o2, w = bw - 6 - o - o2, h = bh - 6 - o2, a = 3; cx.beginPath(); cx.moveTo(l + a, t); cx.lineTo(l + w - a, t); cx.quadraticCurveTo(l + w, t, l + w, t + a); cx.lineTo(l + w, t + h - a); cx.quadraticCurveTo(l + w, t + h, l + w - a, t + h); cx.lineTo(l + a, t + h); cx.quadraticCurveTo(l, t + h, l, t + h - a); cx.lineTo(l, t + a); cx.quadraticCurveTo(l, t, l + a, t); cx.fill(); };
    draw(x, `rgb(${col.map(v => v * j | 0).join(',')})`);
    const hv = 185 + q * 40 | 0; draw(hx, `rgb(${hv},${hv},${hv})`);
  }
  weather(x, S, S, noiseMap(256, 4, 6, 3), 256, 0.22, 0.16);
  weather(hx, S, S, noiseMap(512, 32, 4, 5), 512, 0.3, 0.14);
  // chips and soot
  for (let i = 0; i < 260; i++) { const a = Math.random() * S, b = Math.random() * S, r = 1 + Math.random() * 4; x.fillStyle = `rgba(${Math.random() < .5 ? '60,34,28' : '200,176,150'},0.35)`; x.beginPath(); x.ellipse(a, b, r * 1.6, r, Math.random() * 3, 0, TAU); x.fill(); hx.fillStyle = 'rgba(60,60,60,0.5)'; hx.beginPath(); hx.ellipse(a, b, r * 1.6, r, 0, 0, TAU); hx.fill(); }
  rx.drawImage(hc, 0, 0, 256, 256);
  const rep = [1 / 2.4, 1 / 2.4];
  return { map: ctex(c, rep), normal: normalTex(hc, 3.2, rep) };
}
function plainTextures(base, o) {  // stone, concrete, asphalt, plaster
  const S = o.size || 512, [c, x] = cvs(S, S), [hc, hx] = cvs(S, S);
  x.fillStyle = base; x.fillRect(0, 0, S, S); hx.fillStyle = '#999'; hx.fillRect(0, 0, S, S);
  if (o.specks) for (let i = 0; i < o.specks; i++) { const r = Math.random() * (o.speckR || 2) + 0.5, X = Math.random() * S, Y = Math.random() * S, v = Math.random(); x.fillStyle = v < .5 ? `rgba(0,0,0,${o.speckA || .2})` : `rgba(255,250,240,${o.speckA || .2})`; x.beginPath(); x.arc(X, Y, r, 0, TAU); x.fill(); hx.fillStyle = v < .5 ? 'rgba(40,40,40,.5)' : 'rgba(255,255,255,.45)'; hx.beginPath(); hx.arc(X, Y, r, 0, TAU); hx.fill(); }
  if (o.cracks) for (let i = 0; i < o.cracks; i++) { let X = Math.random() * S, Y = Math.random() * S, a = Math.random() * TAU; [x, hx].forEach(q => { q.lineWidth = 1.6; q.strokeStyle = 'rgba(10,8,8,.55)'; q.beginPath(); q.moveTo(X, Y); }); for (let k = 0; k < 26; k++) { a += (Math.random() - .5) * 0.9; X += Math.cos(a) * 9; Y += Math.sin(a) * 9; x.lineTo(X, Y); hx.lineTo(X, Y); } x.stroke(); hx.stroke(); }
  weather(x, S, S, noiseMap(256, o.f || 4, 6, o.seed || 2), 256, o.amt || 0.2, o.grain || 0.1);
  weather(hx, S, S, noiseMap(512, 16, 5, 9), 512, 0.35, o.hgrain || 0.12);
  if (o.joint) [x, hx].forEach((q, i) => { q.fillStyle = i ? '#222' : 'rgba(30,26,24,.75)'; q.fillRect(0, 0, S, 5); q.fillRect(0, 0, 5, S); });
  const rep = [1 / o.tile, 1 / o.tile];
  return { map: ctex(c, rep), normal: normalTex(hc, o.bump || 2, rep) };
}
function woodTextures() {
  const S = 512, [c, x] = cvs(S, S), [hc, hx] = cvs(S, S), n = noiseMap(256, 4, 4, 11);
  const id = x.createImageData(S, S), hd = hx.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let i = 0; i < S; i++) {
    const w = n[((y >> 1) & 255) * 256 + ((i >> 4) & 255)], ring = 0.5 + 0.5 * Math.sin((y / S * 22 + w * 5) * TAU * 0.5), fib = n[((y * 7) & 255) * 256 + ((i >> 3) & 255)];
    const v = 0.68 + ring * 0.2 + (fib - 0.5) * 0.28, p = (y * S + i) * 4;
    id.data[p] = 255 * v; id.data[p + 1] = 246 * v; id.data[p + 2] = 232 * v; id.data[p + 3] = 255;
    hd.data[p] = hd.data[p + 1] = hd.data[p + 2] = 255 * v; hd.data[p + 3] = 255;
  }
  x.putImageData(id, 0, 0); hx.putImageData(hd, 0, 0);
  return { map: ctex(c, [0.9, 0.9]), normal: normalTex(hc, 1.6, [0.9, 0.9]) };
}
function floorTexture() {  // oak planks
  const S = 512, [c, x] = cvs(S, S), w = woodTextures().map.image, P = 6;
  for (let i = 0; i < P; i++) { x.save(); x.beginPath(); x.rect(0, i * S / P, S, S / P - 1.5); x.clip(); x.drawImage(w, -((i * 137) % 300), i * S / P - ((i * 53) % 200), S * 1.7, S * 1.2); x.globalCompositeOperation = 'multiply'; x.fillStyle = ['#a87848', '#9c6c40', '#b4844f', '#956539', '#a97a4b', '#a06f3f'][i]; x.fillRect(0, i * S / P, S, S / P); x.globalCompositeOperation = 'source-over'; x.fillStyle = 'rgba(20,8,0,.7)'; x.fillRect((i * 211 + 60) % S, i * S / P, 2, S / P); x.restore(); }
  return ctex(c, [1 / 1.2, 1 / 1.2]);
}
function fabricTextures() {
  const S = 256, [c, x] = cvs(S, S), [hc, hx] = cvs(S, S); x.fillStyle = '#eee'; x.fillRect(0, 0, S, S); hx.fillStyle = '#888'; hx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 4) for (let i = 0; i < S; i += 4) { const up = ((i + y) >> 2) & 1, v = up ? 250 : 206; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i, y, 4, 4); hx.fillStyle = up ? '#ddd' : '#555'; hx.fillRect(i + 0.5, y + 0.5, 3, 3); }
  weather(x, S, S, noiseMap(256, 4, 5, 13), 256, 0.14, 0.1);
  return { map: ctex(c, [5, 5]), normal: normalTex(hc, 1.2, [5, 5]) };
}
function louverTexture(base, dark) {
  const [c, x] = cvs(128, 256);
  x.fillStyle = base; x.fillRect(0, 0, 128, 256);
  for (let y = 22; y < 236; y += 15) { const g = x.createLinearGradient(0, y, 0, y + 14); g.addColorStop(0, 'rgba(255,255,255,.28)'); g.addColorStop(0.55, 'rgba(0,0,0,.05)'); g.addColorStop(0.85, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,.8)'); x.fillStyle = g; x.fillRect(14, y, 100, 14); }
  x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 2; x.strokeRect(13, 21, 102, 215); x.strokeRect(1, 1, 126, 254);
  x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(2, 2, 124, 3);
  weather(x, 128, 256, noiseMap(256, 8, 5, 17), 256, 0.24, 0.1);
  for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(205,190,165,${Math.random() * .6})`; x.fillRect(Math.random() * 128, Math.random() * 256, 1 + Math.random() * 6, 1 + Math.random() * 2); } // flaking paint
  return ctex(c);
}
function steelShutterTexture() {
  const [c, x] = cvs(128, 256);
  for (let y = 0; y < 256; y += 16) { const g = x.createLinearGradient(0, y, 0, y + 16); g.addColorStop(0, '#5b626c'); g.addColorStop(0.35, '#c3cad3'); g.addColorStop(0.8, '#838b96'); g.addColorStop(1, '#2f343b'); x.fillStyle = g; x.fillRect(0, y, 128, 16); }
  x.save(); x.beginPath(); x.rect(0, 222, 128, 34); x.clip(); x.fillStyle = '#d8a92a'; x.fillRect(0, 222, 128, 34); x.fillStyle = '#1c1a1a'; for (let i = -3; i < 10; i++) { x.beginPath(); x.moveTo(i * 24, 256); x.lineTo(i * 24 + 12, 256); x.lineTo(i * 24 + 40, 222); x.lineTo(i * 24 + 28, 222); x.fill(); } x.restore();
  weather(x, 128, 256, noiseMap(256, 8, 5, 19), 256, 0.25, 0.08);
  return ctex(c);
}
function signTexture(text, sub, bg, fg) {
  const [c, x] = cvs(512, 128);
  x.fillStyle = bg; x.fillRect(0, 0, 512, 128);
  x.strokeStyle = fg; x.lineWidth = 4; x.strokeRect(9, 9, 494, 110);
  x.fillStyle = fg; x.font = 'bold 58px Impact, Arial Black, sans-serif-condensed, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, 256, sub ? 52 : 66);
  if (sub) { x.font = 'bold 26px Arial, sans-serif'; x.fillText(sub, 256, 100); }
  weather(x, 512, 128, noiseMap(256, 8, 5, 23), 256, 0.22, 0.06);
  for (let i = 0; i < 14; i++) { x.strokeStyle = 'rgba(90,60,40,.25)'; x.lineWidth = 1 + Math.random() * 2; const X = Math.random() * 512; x.beginPath(); x.moveTo(X, 0); x.lineTo(X + Math.random() * 4, 30 + Math.random() * 98); x.stroke(); }
  return ctex(c);
}
function neonTexture(text, color) {
  const [c, x] = cvs(1024, 192);
  x.clearRect(0, 0, 1024, 192);
  x.font = 'bold 120px Impact, Arial Black, sans-serif-condensed, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.shadowColor = color; x.shadowBlur = 40; x.strokeStyle = color; x.lineWidth = 10;
  x.strokeText(text, 512, 100); x.shadowBlur = 20; x.strokeText(text, 512, 100);
  x.shadowBlur = 0; x.strokeStyle = '#fff'; x.lineWidth = 3; x.strokeText(text, 512, 100);
  return ctex(c);
}
function roomWallTexture(a, b, pattern) {  // printed wallpaper
  const [c, x] = cvs(256, 256);
  x.fillStyle = a; x.fillRect(0, 0, 256, 256);
  x.globalAlpha = 0.3; x.fillStyle = b; x.strokeStyle = b;
  if (pattern === 0) for (let i = 0; i < 256; i += 32) { x.fillRect(i, 0, 14, 256); x.fillRect(i + 18, 0, 2, 256); }
  else if (pattern === 1) for (let i = 0; i < 256; i += 32) for (let j = 0; j < 256; j += 32) { const X = i + ((j / 32) % 2) * 16 + 8, Y = j + 16; for (let k = 0; k < 5; k++) { const q = k / 5 * TAU; x.beginPath(); x.ellipse(X + Math.cos(q) * 5, Y + Math.sin(q) * 5, 4, 2.4, q, 0, TAU); x.fill(); } }
  else { x.lineWidth = 2; for (let i = -256; i < 256; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 256, 256); x.moveTo(i + 256, 0); x.lineTo(i, 256); x.stroke(); } }
  x.globalAlpha = 1;
  weather(x, 256, 256, noiseMap(256, 4, 5, 29), 256, 0.1, 0.05);
  return ctex(c, [1 / 1.2, 1 / 1.2]);
}
// windows we never throw at: glass over a dim room, blinds or curtains
function paneTexture(kind) {
  const W = 256, H = 320, [c, x] = cvs(W, H);
  const lit = kind === 'lit';
  let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, lit ? '#f0b566' : '#1d242c'); g.addColorStop(1, lit ? '#a8602e' : '#0e1217'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  if (kind === 'blinds') for (let y = 0; y < H * 0.72; y += 9) { g = x.createLinearGradient(0, y, 0, y + 9); g.addColorStop(0, '#b9b2a2'); g.addColorStop(0.7, '#8c8678'); g.addColorStop(1, '#2a2824'); x.fillStyle = g; x.fillRect(4, y, W - 8, 9); }
  if (kind === 'curtain' || lit) for (const sd of [0, 1]) for (let i = 0; i < 9; i++) { const X = sd ? W - 84 + i * 9.4 : i * 9.4; g = x.createLinearGradient(X, 0, X + 9.4, 0); const p = lit ? ['#c98a4e', '#e8b678', '#8d5427'] : ['#6f665b', '#a59a88', '#443e37']; g.addColorStop(0, p[2]); g.addColorStop(0.45, p[1]); g.addColorStop(1, p[2]); x.fillStyle = g; x.fillRect(X, 0, 10, H); }
  if (lit) { g = x.createRadialGradient(W * .5, H * .36, 4, W * .5, H * .36, 90); g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(0.2, 'rgba(255,214,140,.7)'); g.addColorStop(1, 'rgba(255,190,110,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  if (kind === 'dark') { x.fillStyle = 'rgba(70,60,50,.5)'; x.fillRect(W * .58, H * .55, 60, H); x.beginPath(); x.arc(W * .3, H * .3, 26, 0, TAU); x.fill(); }
  return ctex(c);
}
function softDot() {
  const [c, x] = cvs(64, 64);
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.62)'); g.addColorStop(0.65, 'rgba(255,255,255,0.16)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
function smokeTex() {
  const S = 128, [c, x] = cvs(S, S), n = noiseMap(256, 8, 5, 31), id = x.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let i = 0; i < S; i++) { const r = Math.hypot(i - 63.5, y - 63.5) / 64, a = clamp((1 - r) * 1.5, 0, 1) * clamp((n[y * 2 * 256 + i * 2] - 0.3) * 2.6, 0, 1), p = (y * S + i) * 4, v = 200 + n[y * 256 + i] * 55; id.data[p] = id.data[p + 1] = id.data[p + 2] = v; id.data[p + 3] = a * a * 255; }
  x.putImageData(id, 0, 0); return new THREE.CanvasTexture(c);
}
function shardTex() {
  const [c, x] = cvs(32, 32); const g = x.createLinearGradient(4, 4, 28, 28); g.addColorStop(0, '#fff'); g.addColorStop(1, '#777'); x.fillStyle = g;
  x.beginPath(); x.moveTo(6, 9); x.lineTo(19, 3); x.lineTo(29, 14); x.lineTo(22, 28); x.lineTo(9, 24); x.fill(); return new THREE.CanvasTexture(c);
}
function dropTex() {
  const [c, x] = cvs(32, 32); const g = x.createRadialGradient(16, 16, 2, 16, 16, 14); g.addColorStop(0, 'rgba(255,255,255,.25)'); g.addColorStop(0.75, 'rgba(210,230,245,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(11, 10, 4, 0, TAU); x.fill(); return new THREE.CanvasTexture(c);
}
function squareDot() { const [c, x] = cvs(16, 16); const g = x.createLinearGradient(0, 0, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(1, '#bbb'); x.fillStyle = g; x.fillRect(2, 4, 12, 8); return new THREE.CanvasTexture(c); }

// ---------------------------------------------------------------- basketball skins
const SKINS = [
  { id: 'classic', name: 'Lucky Leather', req: 0, base: '#b8551f', seam: '#17100c', desc: 'Leo\'s worn-out lucky ball' },
  { id: 'street', name: 'Sunset Street', req: 5, base: '#ff9f43', seam: '#5a1e5e', stripes: ['#ff5e7e', '#ffd34d'], desc: '5 stars' },
  { id: 'melon', name: 'Watermelon', req: 10, base: '#3fae4a', seam: '#174d1f', melon: true, desc: '10 stars' },
  { id: 'neon', name: 'Neon Night', req: 16, base: '#141a3a', seam: '#3fe0ff', glow: 0x3fe0ff, desc: '16 stars' },
  { id: 'lava', name: 'Lava Core', req: 22, base: '#5a1408', seam: '#ff9f1c', glow: 0xff5a1c, fire: true, desc: '22 stars' },
  { id: 'disco', name: 'Disco Fever', req: 28, base: '#c9d3e6', seam: '#7a6aa8', disco: true, desc: '28 stars' },
  { id: 'gold', name: 'Golden Hoop', req: 99, base: '#f2b705', seam: '#7a4a00', glow: 0xffc400, gold: true, desc: 'Beat Mr. Vance' },
  { id: 'clock', name: 'Vance\'s Clock', req: 99, base: '#f4ecd8', seam: '#3a2a1a', clock: true, desc: 'Night Shift: score 3000' }
];
// equator, two meridians, and the classic curved seams (planes x = ±0.62)
function ballSeams(x, W, H, color, lw) {
  x.strokeStyle = color; x.lineWidth = lw; x.lineCap = 'round';
  x.beginPath(); x.moveTo(0, H / 2); x.lineTo(W, H / 2); x.stroke();
  [0.25, 0.75].forEach(u => { x.beginPath(); x.moveTo(u * W, 0); x.lineTo(u * W, H); x.stroke(); });
  [0, 0.5].forEach(u0 => {
    for (const sgn of [-1, 1]) {
      x.beginPath(); let first = true;
      for (let j = 0; j <= 160; j++) {
        const lat = (j / 160 - 0.5) * Math.PI; const cl = Math.cos(lat);
        if (cl < 0.62) { first = true; continue; }
        const lon = Math.acos(0.62 / cl) * sgn;
        const raw = ((u0 + lon / TAU) % 1 + 1) % 1 * W, Y = (0.5 - lat / Math.PI) * H;
        if (first) { x.moveTo(raw, Y); first = false; } else if (Math.abs(raw - (x._lx || raw)) > W / 2) x.moveTo(raw, Y); else x.lineTo(raw, Y);
        x._lx = raw;
      }
      x._lx = 0; x.stroke();
    }
  });
}
let _ballNormal = null;
// pebbled leather with recessed rubber channels
function ballNormalTex() {
  if (_ballNormal) return _ballNormal;
  const W = 1024, H = 512, [c, x] = cvs(W, H); x.fillStyle = '#707070'; x.fillRect(0, 0, W, H);
  const step = 7;
  for (let j = 0; j < H / step; j++) { const cl = Math.max(0.12, Math.cos((j * step / H - 0.5) * Math.PI)), sx = step / cl; for (let i = 0; i < W / sx; i++) { x.fillStyle = Math.random() < .5 ? '#d8d8d8' : '#c0c0c0'; x.beginPath(); x.ellipse((i + (j & 1) * .5) * sx + Math.random(), j * step + Math.random(), 2.5 / cl, 2.5, 0, 0, TAU); x.fill(); } }
  ballSeams(x, W, H, '#8a8a8a', 16); ballSeams(x, W, H, '#1a1a1a', 9);
  _ballNormal = normalTex(c, 2.4); _ballNormal.wrapS = THREE.RepeatWrapping; return _ballNormal;
}
function ballCanvas(skin) {
  const W = 1024, H = 512, [c, x] = cvs(W, H);
  x.fillStyle = skin.base; x.fillRect(0, 0, W, H);
  if (skin.stripes) skin.stripes.forEach((s, i) => { x.fillStyle = s; x.fillRect(0, H * (0.28 + i * 0.32), W, H * 0.12); });
  if (skin.melon) for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#2b8a36' : '#7ad06b'; const X = i * W / 16; x.beginPath(); x.moveTo(X, 0); x.bezierCurveTo(X + 10, H * .3, X - 10, H * .7, X, H); x.lineTo(X + W / 32, H); x.bezierCurveTo(X + W / 32 - 10, H * .7, X + W / 32 + 10, H * .3, X + W / 32, 0); x.fill(); }
  if (skin.disco) for (let i = 0; i < 32; i++) for (let j = 0; j < 16; j++) { const v = 150 + Math.random() * 105; x.fillStyle = Math.random() < 0.12 ? ['#ff5e9e', '#3fe0ff', '#ffd34d'][(Math.random() * 3) | 0] : `rgb(${v},${v},${v + 20})`; x.fillRect(i * 32 + 1, j * 32 + 1, 30, 30); }
  if (skin.clock) { x.fillStyle = '#3a2a1a'; x.font = 'bold 68px Georgia, serif'; x.textAlign = 'center'; for (let i = 0; i < 12; i++) x.fillText(['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'][i], (i + 0.5) * W / 12, H * 0.42); }
  if (skin.fire) for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(255,${100 + Math.random() * 120 | 0},20,${0.3 + Math.random() * 0.5})`; x.beginPath(); x.ellipse(Math.random() * W, Math.random() * H, 12 + Math.random() * 40, 6 + Math.random() * 16, 0, 0, TAU); x.fill(); }
  if (!skin.disco) weather(x, W, H, noiseMap(256, 4, 6, 37), 256, 0.2, 0.05);
  // worn, slightly darker leather where hands grip the ball
  if (skin.id === 'classic' || skin.id === 'street') { x.globalCompositeOperation = 'multiply'; for (let i = 0; i < 26; i++) { const X = Math.random() * W, Y = H * (.2 + Math.random() * .6), r = 30 + Math.random() * 80, g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, 'rgba(120,80,60,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(X - r, Y - r, r * 2, r * 2); } x.globalCompositeOperation = 'source-over'; }
  ballSeams(x, W, H, skin.seam, 11);
  if (skin.gold) { x.fillStyle = 'rgba(255,255,220,0.35)'; for (let i = 0; i < 40; i++) x.fillRect(Math.random() * W, Math.random() * H, 4, 4); }
  return c;
}
const _ballTex = {};
function ballTexture(id) {
  if (_ballTex[id]) return _ballTex[id];
  const s = SKINS.find(k => k.id === id) || SKINS[0];
  const t = ctex(ballCanvas(s)); t.wrapS = THREE.RepeatWrapping;
  return (_ballTex[id] = t);
}

// ---------------------------------------------------------------- sky dome (gradient, drifting clouds, sun glow, stars)
const SUN_DIR = V3(-7, 8.4, 10).normalize();
const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, cloud: { value: new THREE.Color() }, shade: { value: new THREE.Color() }, night: { value: 0 }, time: { value: 0 } },
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bot; uniform vec3 cloud; uniform vec3 shade; uniform float night; uniform float time; varying vec3 vP;
  float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * vn(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }
  void main(){ vec3 d = normalize(vP); float h = d.y; vec3 c = h > 0.06 ? mix(mid, top, smoothstep(0.06, 0.62, h)) : mix(bot, mid, smoothstep(-0.12, 0.06, h));
    if (night > 0.5) { vec2 g = floor(vec2(atan(d.z, d.x) * 170.0, h * 270.0)); float s = step(0.997, h21(g)); c += s * smoothstep(0.12, 0.5, h) * (0.45 + 0.35 * sin(time * 2.0 + h21(g + 3.0) * 20.0)); }
    if (h > 0.02) { vec2 u = d.xz / (h + 0.22) * 1.5 + vec2(time * 0.006, 0.0); float n = fbm(u); float m = smoothstep(0.5, 0.78, n) * smoothstep(0.02, 0.16, h); float l = smoothstep(0.0, 0.16, n - fbm(u + vec2(0.12, -0.1))+0.06); c = mix(c, mix(shade, cloud, l), m * 0.85); }
    gl_FragColor = vec4(c, 1.0); }`
}));
scene.add(sky);
scene.fog = new THREE.Fog(0xffb07a, 40, 140);

const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.2); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffc48a, 3); scene.add(sun); scene.add(sun.target);
sun.castShadow = true; sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.022; sun.shadow.radius = 2.2;
Object.assign(sun.shadow.camera, { left: -7.5, right: 7.5, top: 8.5, bottom: -8.5, near: 2, far: 44 });
// warm lamp inside each open window (fixed pool, so shaders never recompile between levels)
const roomLights = [0, 1].map(() => { const l = new THREE.PointLight(lin(0xffc98a), 0, 7.5, 1.5); scene.add(l); return l; });

const PALETTES = {
  1: { top: 0x3f74b8, mid: 0xc9c7bd, bot: 0xd9b79a, cloud: 0xfff3e2, shade: 0xa9a3ac, fog: 0xc9bcae, sun: 0xffdcb0, sunI: 3.1, sky: 0xbcd3ee, gnd: 0x8d7460, env: 0.62, hemiI: 0.25, exp: 0.9, lamp: 4.2, night: 0 },
  2: { top: 0x46659c, mid: 0xe3b48c, bot: 0xe89a6a, cloud: 0xffdcb4, shade: 0x9a7f8e, fog: 0xd9a988, sun: 0xffbe80, sunI: 3.0, sky: 0xc7b9cf, gnd: 0x8a6650, env: 0.58, hemiI: 0.22, exp: 0.92, lamp: 4.6, night: 0 },
  3: { top: 0x0c1330, mid: 0x2b3158, bot: 0x8a5a58, cloud: 0x4a4a70, shade: 0x1c2040, fog: 0x262a48, sun: 0x9db4ff, sunI: 0.62, sky: 0x4a5a9a, gnd: 0x3a2a34, env: 0.5, hemiI: 0.4, exp: 1.2, lamp: 6.5, night: 1 },
  finale: { top: 0x3d84d0, mid: 0xcfe0ea, bot: 0xe8d8c0, cloud: 0xffffff, shade: 0xb4bccb, fog: 0xd6d8d8, sun: 0xfff0d8, sunI: 3.3, sky: 0xcfe2f8, gnd: 0x97826c, env: 0.7, hemiI: 0.3, exp: 0.98, lamp: 6, night: 0 }
};
// reflections and ambient light: a small street scene baked into an environment map
const _env = {};
function envFor(key) {
  if (_env[key]) return _env[key];
  const p = PALETTES[key], sc = new THREE.Scene(), n = p.night > 0.5;
  const b = (hex, k, o) => new THREE.MeshBasicMaterial(Object.assign({ color: lin(hex).multiplyScalar(k), toneMapped: false }, o || {}));
  const dome = new THREE.SphereGeometry(50, 24, 16), ca = new Float32Array(dome.attributes.position.count * 3), y = dome.attributes.position;
  const T = lin(p.top), M = lin(p.sky), Gd = lin(p.gnd).multiplyScalar(0.55), q = new THREE.Color();
  for (let i = 0; i < y.count; i++) { const h = y.getY(i) / 50; if (h > 0) q.copy(M).lerp(T, smooth(clamp(h * 1.3, 0, 1))); else q.copy(M).lerp(Gd, clamp(-h * 9, 0, 1)); q.toArray(ca, i * 3); }
  dome.setAttribute('color', new THREE.BufferAttribute(ca, 3));
  sc.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, toneMapped: false })));
  // buildings across the street, seen as reflections in the glass
  for (let i = 0; i < 13; i++) { const h = 7 + ((i * 53) % 11), m = mesh(new THREE.BoxGeometry(6, h, 4), b([0x7a6a60, 0x8c7a6c, 0x66606a][i % 3], n ? 0.16 : 0.7), -36 + i * 6, h / 2 - 5, 26 + (i % 3) * 3, sc); if (n) for (let k = 0; k < 5; k++) mesh(new THREE.PlaneGeometry(0.9, 1.2), b(0xffc070, 1.5, { side: THREE.DoubleSide }), m.position.x - 2 + k, -2 + ((k * 37 + i * 11) % 9), m.position.z - 2.1, sc); }
  const s = mesh(new THREE.SphereGeometry(n ? 1.2 : 3.2, 12, 8), b(p.sun, n ? 6 : 26), 0, 0, 0, sc); s.position.copy(SUN_DIR).multiplyScalar(42);
  if (n) { mesh(new THREE.PlaneGeometry(12, 2), b(0xff4fa3, 3, { side: THREE.DoubleSide }), 10, 12, 20, sc); }
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(sc, 0.03, 0.1, 100); pm.dispose();
  sc.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return (_env[key] = rt.texture);
}
let NIGHT = 0;
function applyPalette(key) {
  const p = PALETTES[key];
  const u = sky.material.uniforms;
  u.top.value.setHex(p.top); u.mid.value.setHex(p.mid); u.bot.value.setHex(p.bot); u.cloud.value.setHex(p.cloud); u.shade.value.setHex(p.shade); u.night.value = p.night;
  scene.fog.color.setHex(p.fog);
  sun.color.copy(lin(p.sun)); sun.intensity = p.sunI;
  hemi.color.copy(lin(p.sky)); hemi.groundColor.copy(lin(p.gnd)); hemi.intensity = p.hemiI;
  scene.environment = envFor(key); ENV_I = p.env;
  renderer.toneMappingExposure = p.exp;
  roomLights.forEach(l => { l.userData.on = p.lamp; });
  NIGHT = p.night;
  Music.night = p.night > 0.5;
}
let ENV_I = 0.6;

// ---------------------------------------------------------------- quality: 2 high, 1 medium, 0 low (drops by itself on slow phones)
const Quality = {
  level: 2, t: 0, n: 0, warm: 0,
  init() { const q = Save.data.gfx; this.level = q == null ? 2 : q; this.apply(); },
  apply() {
    const q = this.level; sun.castShadow = q > 0;
    const sz = q > 1 ? 2048 : 1024;
    if (sun.shadow.mapSize.x !== sz) { sun.shadow.mapSize.set(sz, sz); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    if (typeof resize === 'function') resize();
  },
  get ratio() { return [1, 1.5, 2][this.level]; },
  set(q) { this.level = q; Save.data.gfx = q; Save.save(); this.apply(); this.t = this.n = 0; this.warm = 0; },
  // only judges frames while the player is actually throwing
  frame(dt) {
    if (Save.data.gfxManual || !this.level || Game.mode !== 'play') return;
    if (this.warm < 1.5) { this.warm += dt; return; }
    this.t += dt; this.n++;
    if (this.t > 3) { const fps = this.n / this.t; this.t = this.n = 0; if (fps < 38) this.set(this.level - 1); }
  }
};

// ---------------------------------------------------------------- particles
class PSys {
  constructor(tex, max, additive, spin = 0, tumble = false) {
    this.max = max; this.spin = spin; this.tumble = tumble; this.n = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.size = new Float32Array(max); this.alpha = new Float32Array(max); this.rot = new Float32Array(max * 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('pcolor', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('psize', new THREE.BufferAttribute(this.size, 1));
    g.setAttribute('palpha', new THREE.BufferAttribute(this.alpha, 1));
    g.setAttribute('prot', new THREE.BufferAttribute(this.rot, 2));
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, scale: { value: 600 } },
      vertexShader: `attribute vec3 pcolor; attribute float psize; attribute float palpha; attribute vec2 prot; uniform float scale; varying vec3 vC; varying float vA; varying vec3 vR;
        void main(){ vC = pcolor * (0.72 + 0.28 * abs(prot.y)); vA = palpha; vR = vec3(cos(prot.x), sin(prot.x), max(0.15, abs(prot.y))); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = psize * scale / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA; varying vec3 vR; void main(){ vec2 q = gl_PointCoord - 0.5; q = vec2(q.x * vR.x + q.y * vR.y, (q.y * vR.x - q.x * vR.y) / vR.z); if (max(abs(q.x), abs(q.y)) > 0.5) discard; vec4 t = texture2D(map, q + 0.5); float a = t.a * vA; if (a < 0.02) discard; gl_FragColor = vec4(vC * t.rgb, a); }`,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 5;
    scene.add(this.points);
    this.p = [];
    for (let i = 0; i < max; i++) this.p.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, s: 0.1, s2: 0.1, r: 1, g: 1, b: 1, grav: 9.8, drag: 0, sway: 0, floor: -99, a: 0, w: 0, f: 0 });
    this.cursor = 0;
  }
  emit(o) {
    const n = o.n || 10, cols = o.colors || [o.color || 0xffffff];
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const p = this.p[this.cursor]; this.cursor = (this.cursor + 1) % this.max;
      const sp = (o.speed || 3) * (0.35 + Math.random() * 0.65);
      let dx = Math.random() * 2 - 1, dy = Math.random() * 2 - 1, dz = Math.random() * 2 - 1;
      const L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L;
      const dir = o.dir;
      if (dir) { const sp2 = o.spread == null ? 0.6 : o.spread; dx = dir.x + dx * sp2; dy = dir.y + dy * sp2; dz = dir.z + dz * sp2; }
      p.x = o.x + (Math.random() - 0.5) * (o.jx || 0); p.y = o.y + (Math.random() - 0.5) * (o.jy || 0); p.z = o.z + (Math.random() - 0.5) * (o.jz || 0);
      p.vx = dx * sp; p.vy = dy * sp + (o.up || 0); p.vz = dz * sp;
      p.max = p.life = (o.life || 1) * (0.6 + Math.random() * 0.5);
      p.s = (o.size || 0.12) * (0.6 + Math.random() * 0.8); p.s2 = o.size2 == null ? p.s * 0.3 : o.size2;
      c.setHex(cols[(Math.random() * cols.length) | 0]); p.r = c.r; p.g = c.g; p.b = c.b;
      p.grav = o.grav == null ? 9.8 : o.grav; p.drag = o.drag || 0; p.sway = o.sway || 0; p.a = Math.random() * TAU; p.w = (Math.random() * 2 - 1) * this.spin; p.f = 4 + Math.random() * 9; p.floor = o.floor == null ? -99 : o.floor;
    }
  }
  update(dt) {
    let k = 0;
    for (let i = 0; i < this.max; i++) {
      const p = this.p[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy -= p.grav * dt;
      if (p.drag) { const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy *= f; p.vz *= f; }
      if (p.sway) p.vx += Math.sin(p.life * 7 + i) * p.sway * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < p.floor) { p.y = p.floor; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; p.w *= 0.5; }
      p.a += p.w * dt;
      this.rot[k * 2] = p.a; this.rot[k * 2 + 1] = this.tumble ? Math.cos(p.life * p.f + i) : 1;
      const t = p.life / p.max;
      this.pos[k * 3] = p.x; this.pos[k * 3 + 1] = p.y; this.pos[k * 3 + 2] = p.z;
      this.col[k * 3] = p.r; this.col[k * 3 + 1] = p.g; this.col[k * 3 + 2] = p.b;
      this.size[k] = lerp(p.s2, p.s, t); this.alpha[k] = Math.min(1, t * 3);
      k++;
    }
    this.n = k;
    this.geo.setDrawRange(0, k);
    const a = this.geo.attributes; a.position.needsUpdate = a.pcolor.needsUpdate = a.psize.needsUpdate = a.palpha.needsUpdate = a.prot.needsUpdate = true;
  }
  clear() { for (const p of this.p) p.life = 0; }
}
const TEX_SOFT = softDot();
// smoke = dust and steam, drop = water, bits = tumbling chips, conf = paper / feathers, glow = sparks and light
const FX = {
  soft: new PSys(TEX_SOFT, 300, false), smoke: new PSys(smokeTex(), 260, false, 0.8), drop: new PSys(dropTex(), 400, false),
  bits: new PSys(shardTex(), 500, false, 12, true), conf: new PSys(squareDot(), 500, false, 5, true), glow: new PSys(TEX_SOFT, 500, true)
};
function fxScale() { const s = VIEW_H * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360)); for (const k in FX) FX[k].mat.uniforms.scale.value = s; }

// ---------------------------------------------------------------- floating comic text
const popups = [];
function popText(text, pos, o = {}) {
  const [c, x] = cvs(512, 160);
  const size = o.size || 84;
  x.font = `bold ${size}px Impact, 'Arial Black', sans-serif-condensed, 'Roboto Condensed', sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (o.bubble) {
    x.fillStyle = '#fff'; x.strokeStyle = '#1b0f22'; x.lineWidth = 8;
    const w = Math.min(500, x.measureText(text).width + 50);
    x.beginPath(); x.ellipse(256, 76, w / 2, 62, 0, 0, TAU); x.fill(); x.stroke();
    x.fillStyle = '#1b0f22'; x.fillText(text, 256, 80);
  } else {
    x.lineJoin = 'round';
    x.strokeStyle = '#1b0f22'; x.lineWidth = 18; x.strokeText(text, 256, 86);
    const g = x.createLinearGradient(0, 40, 0, 130); const cols = o.colors || ['#fff6a0', '#ffb020'];
    g.addColorStop(0, cols[0]); g.addColorStop(1, cols[1]);
    x.fillStyle = g; x.fillText(text, 256, 82);
    x.fillStyle = 'rgba(255,255,255,0.5)'; x.font = `bold ${size}px Impact, 'Arial Black', sans-serif-condensed, 'Roboto Condensed', sans-serif`;
  }
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, toneMapped: false }));
  sp.renderOrder = 20;
  const s = o.scale || 1.6;
  sp.scale.set(s * 3.2, s, 1);
  sp.position.copy(pos);
  scene.add(sp);
  popups.push({ sp, t: 0, life: o.life || 1.3, s, delay: o.delay || 0, vy: o.vy == null ? 0.7 : o.vy });
  sp.visible = !(o.delay > 0);
}
function updatePopups(dt) {
  for (let i = popups.length - 1; i >= 0; i--) {
    const p = popups[i];
    if (p.delay > 0) { p.delay -= dt; if (p.delay <= 0) p.sp.visible = true; continue; }
    p.t += dt;
    const k = p.t / p.life;
    const pop = p.t < 0.18 ? 0.4 + 0.8 * smooth(p.t / 0.18) * 1.15 : 1;
    p.sp.scale.set(p.s * 3.2 * pop, p.s * pop, 1);
    p.sp.position.y += p.vy * dt;
    p.sp.material.opacity = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
    if (k >= 1) { scene.remove(p.sp); p.sp.material.map.dispose(); p.sp.material.dispose(); popups.splice(i, 1); }
  }
}
function clearPopups() { for (const p of popups) { scene.remove(p.sp); p.sp.material.map.dispose(); p.sp.material.dispose(); } popups.length = 0; }

// =====================================================================
//  Scene, materials, procedural textures, sky, particles, pop-up text
// =====================================================================
const wrap = $('wrap');
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setClearColor(0x1b0f22);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, 9 / 16, 0.1, 600);
let VIEW_W = 360, VIEW_H = 640;

// 4-band cel-shading ramp
const GRAD = (() => {
  const d = new Uint8Array([85, 85, 85, 255, 160, 160, 160, 255, 225, 225, 225, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 4, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
})();

const _mat = {};
function TM(color, extra) {
  const k = 't' + color + (extra ? JSON.stringify(extra) : '');
  return _mat[k] || (_mat[k] = new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: GRAD }, extra || {})));
}
function BM(color, extra) {
  const k = 'b' + color + (extra ? JSON.stringify(extra) : '');
  return _mat[k] || (_mat[k] = new THREE.MeshBasicMaterial(Object.assign({ color }, extra || {})));
}
const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x1b0f22, side: THREE.BackSide });

const _geo = {};
const G = {
  box(w, h, d) { const k = `b${w}|${h}|${d}`; return _geo[k] || (_geo[k] = new THREE.BoxGeometry(w, h, d)); },
  sph(r, a = 16, b = 12) { const k = `s${r}|${a}|${b}`; return _geo[k] || (_geo[k] = new THREE.SphereGeometry(r, a, b)); },
  cyl(rt, rb, h, s = 12, open) { const k = `c${rt}|${rb}|${h}|${s}|${open}`; return _geo[k] || (_geo[k] = new THREE.CylinderGeometry(rt, rb, h, s, 1, !!open)); },
  cone(r, h, s = 10) { const k = `k${r}|${h}|${s}`; return _geo[k] || (_geo[k] = new THREE.ConeGeometry(r, h, s)); },
  tor(r, t, a = 10, b = 28) { const k = `t${r}|${t}|${a}|${b}`; return _geo[k] || (_geo[k] = new THREE.TorusGeometry(r, t, a, b)); },
  plane(w, h) { const k = `p${w}|${h}`; return _geo[k] || (_geo[k] = new THREE.PlaneGeometry(w, h)); }
};
function mesh(geo, mat, x, y, z, parent) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0);
  if (parent) parent.add(m); return m;
}
function box(w, h, d, mat, x, y, z, parent) { return mesh(G.box(w, h, d), mat, x, y, z, parent); }
function outline(m, s = 1.06) { const o = new THREE.Mesh(m.geometry, OUTLINE); o.scale.setScalar(s); m.add(o); return o; }

// ---------------------------------------------------------------- canvas texture helpers
function cvs(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function ctex(c, rep) {
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}
const TEX = {};
function brickTexture() {
  const [c, x] = cvs(512, 512);
  x.fillStyle = '#d8c2a6'; x.fillRect(0, 0, 512, 512);
  const rows = 16, bh = 512 / rows, bw = 64;
  const cols = ['#b4533a', '#a94a34', '#bf5f43', '#9e4330', '#c26a4a', '#a35038', '#b85a3e'];
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * bw / 2;
    for (let i = -1; i < 9; i++) {
      const X = i * bw + off, Y = r * bh;
      x.fillStyle = cols[(Math.random() * cols.length) | 0];
      x.fillRect(X + 2, Y + 2, bw - 4, bh - 4);
      x.fillStyle = 'rgba(255,220,180,0.12)'; x.fillRect(X + 2, Y + 2, bw - 4, 4);
      x.fillStyle = 'rgba(40,10,10,0.18)'; x.fillRect(X + 2, Y + bh - 6, bw - 4, 4);
      for (let k = 0; k < 6; k++) { x.fillStyle = `rgba(${Math.random() < .5 ? '60,20,10' : '255,200,160'},0.12)`; x.fillRect(X + 4 + Math.random() * (bw - 10), Y + 4 + Math.random() * (bh - 10), 3, 3); }
    }
  }
  return ctex(c, [1 / 2.4, 1 / 2.4]);
}
function stoneTexture() {
  const [c, x] = cvs(128, 128);
  x.fillStyle = '#e9dcc4'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '120,100,80' : '255,255,255'},0.15)`; x.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
  return ctex(c, [1, 1]);
}
function asphaltTexture() {
  const [c, x] = cvs(256, 256);
  x.fillStyle = '#3a3340'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '200,190,210'},0.12)`; x.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  return ctex(c, [10, 10]);
}
function louverTexture(base, dark) {
  const [c, x] = cvs(64, 128);
  x.fillStyle = base; x.fillRect(0, 0, 64, 128);
  x.fillStyle = dark; x.fillRect(0, 0, 64, 6); x.fillRect(0, 122, 64, 6); x.fillRect(0, 0, 5, 128); x.fillRect(59, 0, 5, 128);
  for (let y = 12; y < 120; y += 9) { x.fillStyle = dark; x.fillRect(6, y, 52, 3); x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(6, y + 3, 52, 2); }
  return ctex(c);
}
function steelShutterTexture() {
  const [c, x] = cvs(64, 128);
  x.fillStyle = '#7d8796'; x.fillRect(0, 0, 64, 128);
  for (let y = 0; y < 128; y += 10) { x.fillStyle = '#5a6270'; x.fillRect(0, y, 64, 3); x.fillStyle = '#aab3c0'; x.fillRect(0, y + 3, 64, 2); }
  x.fillStyle = '#ffd34d'; for (let i = -2; i < 8; i++) { x.beginPath(); x.moveTo(i * 12, 128); x.lineTo(i * 12 + 6, 128); x.lineTo(i * 12 + 18, 112); x.lineTo(i * 12 + 12, 112); x.fill(); }
  x.fillStyle = '#1b0f22'; for (let i = -2; i < 8; i++) { x.beginPath(); x.moveTo(i * 12 + 6, 128); x.lineTo(i * 12 + 12, 128); x.lineTo(i * 12 + 24, 112); x.lineTo(i * 12 + 18, 112); x.fill(); }
  return ctex(c);
}
function signTexture(text, sub, bg, fg) {
  const [c, x] = cvs(512, 128);
  x.fillStyle = bg; x.fillRect(0, 0, 512, 128);
  x.strokeStyle = fg; x.lineWidth = 6; x.strokeRect(8, 8, 496, 112);
  x.fillStyle = fg; x.font = 'bold 58px Impact, Arial Black, sans-serif-condensed, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, 256, sub ? 52 : 66);
  if (sub) { x.font = 'bold 26px Arial, sans-serif'; x.fillText(sub, 256, 100); }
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
function roomWallTexture(a, b, pattern) {
  const [c, x] = cvs(256, 256);
  const g = x.createRadialGradient(128, 110, 10, 128, 128, 200); g.addColorStop(0, a); g.addColorStop(1, b);
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.globalAlpha = 0.12; x.fillStyle = '#000';
  if (pattern === 0) for (let i = 0; i < 256; i += 24) x.fillRect(i, 0, 8, 256);
  else if (pattern === 1) for (let i = 0; i < 256; i += 28) for (let j = 0; j < 256; j += 28) { x.beginPath(); x.arc(i + ((j / 28) % 2) * 14, j, 5, 0, TAU); x.fill(); }
  else for (let i = 0; i < 256; i += 32) for (let j = 0; j < 256; j += 32) x.fillRect(i + ((j / 32) % 2) * 16, j, 10, 10);
  x.globalAlpha = 1;
  return ctex(c);
}
function softDot() {
  const [c, x] = cvs(64, 64);
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return ctex(c);
}
function squareDot() { const [c, x] = cvs(16, 16); x.fillStyle = '#fff'; x.fillRect(2, 2, 12, 12); return ctex(c); }

// ---------------------------------------------------------------- basketball skins
const SKINS = [
  { id: 'classic', name: 'Lucky Leather', req: 0, base: '#e8641c', seam: '#1b0f22', desc: 'Leo\'s worn-out lucky ball' },
  { id: 'street', name: 'Sunset Street', req: 5, base: '#ff9f43', seam: '#5a1e5e', stripes: ['#ff5e7e', '#ffd34d'], desc: '5 stars' },
  { id: 'melon', name: 'Watermelon', req: 10, base: '#3fae4a', seam: '#174d1f', melon: true, desc: '10 stars' },
  { id: 'neon', name: 'Neon Night', req: 16, base: '#141a3a', seam: '#3fe0ff', glow: 0x3fe0ff, desc: '16 stars' },
  { id: 'lava', name: 'Lava Core', req: 22, base: '#5a1408', seam: '#ff9f1c', glow: 0xff5a1c, fire: true, desc: '22 stars' },
  { id: 'disco', name: 'Disco Fever', req: 28, base: '#c9d3e6', seam: '#7a6aa8', disco: true, desc: '28 stars' },
  { id: 'gold', name: 'Golden Hoop', req: 99, base: '#f2b705', seam: '#7a4a00', glow: 0xffc400, gold: true, desc: 'Beat Mr. Vance' },
  { id: 'clock', name: 'Vance\'s Clock', req: 99, base: '#f4ecd8', seam: '#3a2a1a', clock: true, desc: 'Night Shift: score 3000' }
];
function ballCanvas(skin) {
  const W = 512, H = 256, [c, x] = cvs(W, H);
  x.fillStyle = skin.base; x.fillRect(0, 0, W, H);
  if (skin.stripes) skin.stripes.forEach((s, i) => { x.fillStyle = s; x.fillRect(0, H * (0.28 + i * 0.32), W, H * 0.12); });
  if (skin.melon) for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#2b8a36' : '#7ad06b'; const X = i * W / 16; x.beginPath(); x.moveTo(X, 0); x.bezierCurveTo(X + 10, H * .3, X - 10, H * .7, X, H); x.lineTo(X + W / 32, H); x.bezierCurveTo(X + W / 32 - 10, H * .7, X + W / 32 + 10, H * .3, X + W / 32, 0); x.fill(); }
  if (skin.disco) for (let i = 0; i < 32; i++) for (let j = 0; j < 16; j++) { const v = 150 + Math.random() * 105; x.fillStyle = Math.random() < 0.12 ? ['#ff5e9e', '#3fe0ff', '#ffd34d'][(Math.random() * 3) | 0] : `rgb(${v},${v},${v + 20})`; x.fillRect(i * 16 + 1, j * 16 + 1, 14, 14); }
  if (skin.clock) { x.fillStyle = '#3a2a1a'; x.font = 'bold 34px Georgia, serif'; x.textAlign = 'center'; for (let i = 0; i < 12; i++) x.fillText(['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'][i], (i + 0.5) * W / 12, H * 0.42); }
  if (skin.fire) for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(255,${100 + Math.random() * 120 | 0},20,${0.3 + Math.random() * 0.5})`; x.beginPath(); x.ellipse(Math.random() * W, Math.random() * H, 6 + Math.random() * 20, 3 + Math.random() * 8, 0, 0, TAU); x.fill(); }
  // pebble grain
  if (!skin.disco) for (let i = 0; i < 5000; i++) { x.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.08)'; x.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
  // seams: equator, two meridians, and the classic curved seams (planes x = ±0.62)
  x.strokeStyle = skin.seam; x.lineWidth = 7; x.lineCap = 'round';
  x.beginPath(); x.moveTo(0, H / 2); x.lineTo(W, H / 2); x.stroke();
  [0.25, 0.75].forEach(u => { x.beginPath(); x.moveTo(u * W, 0); x.lineTo(u * W, H); x.stroke(); });
  [0, 0.5].forEach(u0 => {
    for (const sgn of [-1, 1]) {
      x.beginPath(); let first = true;
      for (let j = 0; j <= 120; j++) {
        const lat = (j / 120 - 0.5) * Math.PI; const cl = Math.cos(lat);
        if (cl < 0.62) { first = true; continue; }
        const lon = Math.acos(0.62 / cl) * sgn;
        const X = ((u0 + lon / TAU) % 1 + 1) % 1 * W, Y = (0.5 - lat / Math.PI) * H;
        if (first) { x.moveTo(X, Y); first = false; } else x.lineTo(X, Y);
      }
      x.stroke();
    }
  });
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

// ---------------------------------------------------------------- sky dome
const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, night: { value: 0 }, time: { value: 0 } },
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bot; uniform float night; uniform float time; varying vec3 vP;
  float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
  void main(){ float h = vP.y; vec3 c = h > 0.08 ? mix(mid, top, smoothstep(0.08, 0.6, h)) : mix(bot, mid, smoothstep(-0.1, 0.08, h));
    vec2 g = floor(vec2(atan(vP.z, vP.x) * 160.0, h * 260.0)); float s = step(0.9965, h21(g));
    c += s * night * smoothstep(0.15, 0.5, h) * (0.6 + 0.4 * sin(time * 2.0 + h21(g + 3.0) * 20.0));
    gl_FragColor = vec4(c, 1.0); }`
}));
scene.add(sky);
scene.fog = new THREE.Fog(0xffb07a, 40, 140);

const hemi = new THREE.HemisphereLight(0xffe0c0, 0x6a4a6a, 0.65); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffc48a, 0.95); sun.position.set(-6, 9, 12); scene.add(sun);
const amb = new THREE.AmbientLight(0xffffff, 0.12); scene.add(amb);

const PALETTES = {
  1: { top: 0x4f7fd6, mid: 0xffb36b, bot: 0xff7e5f, fog: 0xffa77a, sun: 0xffc48a, sunI: 0.95, hemiS: 0xffe0c0, hemiG: 0x6a4a6a, hemiI: 0.65, night: 0 },
  2: { top: 0x5a5fc4, mid: 0xff9a6b, bot: 0xff6f6a, fog: 0xff9278, sun: 0xffa86a, sunI: 0.9, hemiS: 0xffcfb8, hemiG: 0x5e3f66, hemiI: 0.6, night: 0.1 },
  3: { top: 0x15103d, mid: 0x5d2a7a, bot: 0xff7a4a, fog: 0x4a2a66, sun: 0xff8a5a, sunI: 0.5, hemiS: 0x8a6ad8, hemiG: 0x2a1a3a, hemiI: 0.5, night: 1 },
  finale: { top: 0x6ab0ff, mid: 0xffd6a0, bot: 0xffb08a, fog: 0xffd0a8, sun: 0xfff0d0, sunI: 1.0, hemiS: 0xfff0e0, hemiG: 0x7a6a7a, hemiI: 0.7, night: 0 }
};
let NIGHT = 0;
function applyPalette(key) {
  const p = PALETTES[key];
  const u = sky.material.uniforms;
  u.top.value.setHex(p.top); u.mid.value.setHex(p.mid); u.bot.value.setHex(p.bot); u.night.value = p.night;
  scene.fog.color.setHex(p.fog);
  sun.color.setHex(p.sun); sun.intensity = p.sunI;
  hemi.color.setHex(p.hemiS); hemi.groundColor.setHex(p.hemiG); hemi.intensity = p.hemiI;
  NIGHT = p.night;
  Music.night = p.night > 0.5;
}

// ---------------------------------------------------------------- particles
class PSys {
  constructor(tex, max, additive) {
    this.max = max; this.n = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.size = new Float32Array(max); this.alpha = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('pcolor', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('psize', new THREE.BufferAttribute(this.size, 1));
    g.setAttribute('palpha', new THREE.BufferAttribute(this.alpha, 1));
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, scale: { value: 600 } },
      vertexShader: `attribute vec3 pcolor; attribute float psize; attribute float palpha; uniform float scale; varying vec3 vC; varying float vA;
        void main(){ vC = pcolor; vA = palpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = psize * scale / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA; void main(){ vec4 t = texture2D(map, gl_PointCoord); float a = t.a * vA; if (a < 0.02) discard; gl_FragColor = vec4(vC * t.rgb, a); }`,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 5;
    scene.add(this.points);
    this.p = [];
    for (let i = 0; i < max; i++) this.p.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, s: 0.1, s2: 0.1, r: 1, g: 1, b: 1, grav: 9.8, drag: 0, sway: 0, floor: -99 });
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
      p.grav = o.grav == null ? 9.8 : o.grav; p.drag = o.drag || 0; p.sway = o.sway || 0; p.floor = o.floor == null ? -99 : o.floor;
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
      if (p.y < p.floor) { p.y = p.floor; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; }
      const t = p.life / p.max;
      this.pos[k * 3] = p.x; this.pos[k * 3 + 1] = p.y; this.pos[k * 3 + 2] = p.z;
      this.col[k * 3] = p.r; this.col[k * 3 + 1] = p.g; this.col[k * 3 + 2] = p.b;
      this.size[k] = lerp(p.s2, p.s, t); this.alpha[k] = Math.min(1, t * 3);
      k++;
    }
    this.n = k;
    this.geo.setDrawRange(0, k);
    const a = this.geo.attributes; a.position.needsUpdate = a.pcolor.needsUpdate = a.psize.needsUpdate = a.palpha.needsUpdate = true;
  }
  clear() { for (const p of this.p) p.life = 0; }
}
const TEX_SOFT = softDot(), TEX_SQ = squareDot();
const FX = { soft: new PSys(TEX_SOFT, 700, false), glow: new PSys(TEX_SOFT, 500, true), bits: new PSys(TEX_SQ, 700, false) };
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
  const t = new THREE.CanvasTexture(c);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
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

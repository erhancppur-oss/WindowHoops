// =====================================================================
//  World: the Sunset Apartments facade, street, and level obstacles
// =====================================================================
const ACT_E = { 1: 1.6, 2: 5.2, 3: 8.8 };   // Leo's eye height per act (street / fire escape / rooftop across)
const BALL_R = 0.17;
let brickMat = null, stoneMat = null, asphaltMat = null, walkMat = null, louverMats = null, steelMat = null, ironMat = null, frameMat = null, paneMats = null, aoMat = null, streakMat = null;
function initSharedMats() {
  const tiled = (t, o) => { const m = std(Object.assign({ map: t.map, normalMap: t.normal }, o)); m.userData.tile = true; return m; };
  brickMat = tiled(brickTextures(), { roughness: 0.9 }); brickMat.shadowSide = THREE.FrontSide;
  stoneMat = tiled(plainTextures('#b9ad98', { tile: 1.6, amt: 0.22, bump: 2.2, specks: 500, seed: 2 }), { roughness: 0.86 });
  asphaltMat = tiled(plainTextures('#4b4a4b', { size: 1024, tile: 4, amt: 0.26, bump: 2.6, specks: 14000, speckR: 1.1, speckA: 0.2, cracks: 5, seed: 6 }), { roughness: 0.94 });
  walkMat = tiled(plainTextures('#9b968d', { tile: 1.5, amt: 0.2, bump: 2, specks: 1600, speckA: 0.14, cracks: 2, joint: true, seed: 8 }), { roughness: 0.88 });
  louverMats = ['#3d6a58', '#44607e', '#8a4a3a'].map(c => std({ map: louverTexture(c), roughness: 0.62 }));
  steelMat = std({ map: steelShutterTexture(), roughness: 0.34, metalness: 0.75 });
  ironMat = std({ color: 0x24262a, roughness: 0.48, metalness: 0.55 });
  frameMat = std({ color: 0xe4ddce, roughness: 0.5 });
  paneMats = {}; ['blinds', 'curtain', 'dark', 'lit'].forEach(k => { const t = paneTexture(k), m = std({ map: t, roughness: 0.06, metalness: 0.0 }); m.userData.env = 2.6; if (k === 'lit') { m.emissive = lin(0xffffff); m.emissiveMap = t; m.emissiveIntensity = 0.75; } paneMats[k] = m; });
  // soft contact shadow and rain streaks, drawn as overlays on the brick
  const [c, x] = cvs(64, 64), im = x.createImageData(64, 64);
  for (let i = 0; i < 4096; i++) { const X = Math.abs((i & 63) / 31.5 - 1), Y = Math.abs((i >> 6) / 31.5 - 1), d = Math.max(0, 1 - Math.pow(Math.pow(X, 6) + Math.pow(Y, 6), 1 / 6)); im.data[i * 4 + 3] = Math.min(1, d * 4) * 150; }
  x.putImageData(im, 0, 0);
  const ov = t => new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  aoMat = ov(ctex(c));
  const [c2, x2] = cvs(256, 128);
  for (let i = 0; i < 90; i++) { const X = Math.random() * 256, L = 20 + Math.random() * 105, w = 1 + Math.random() * 5, g = x2.createLinearGradient(0, 0, 0, L), e = Math.min(1, X / 30, (256 - X) / 30); g.addColorStop(0, `rgba(28,20,16,${0.32 * e * Math.random()})`); g.addColorStop(1, 'rgba(28,20,16,0)'); x2.fillStyle = g; x2.fillRect(X, 0, w, L); }
  streakMat = ov(ctex(c2));
}

// hanging clothes cut from outlines, with soft folds
function clothGeo(kind) {
  const k = 'cl' + kind; if (_geo[k]) return _geo[k];
  const half = { shirt: y => y > -0.2 ? (y > -0.04 ? 0.2 : 0.31 - Math.max(0, -y - 0.1) * 0.5) : 0.215 + (-y - 0.2) * 0.05, jeans: () => 0.2, towel: () => 0.17 }[kind], H = { shirt: 0.66, jeans: 0.78, towel: 0.4 }[kind];
  const nx = 16, ny = 14, g = new THREE.PlaneGeometry(1, H, nx, ny); g.translate(0, -H / 2, 0);
  const p = g.attributes.position, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i) * 2, y = p.getY(i); let x = X * half(y);
    if (kind === 'jeans' && y < -0.26) x += Math.sign(X || 1) * 0.02 * (Math.abs(X) < 0.13 ? 1 : 0.4);
    const f = -y / H; p.setX(i, x); p.setY(i, y - (kind === 'shirt' ? Math.max(0, 0.12 - Math.abs(x)) * (f < 0.02 ? 0.35 : 0) : 0));
    p.setZ(i, Math.sin(x * 34 + y * 5) * 0.014 * (0.4 + f) + Math.sin(x * 13 - y * 9) * 0.012); u.setXY(i, x, y);
  }
  if (kind === 'jeans') { const ix = [], a = g.index.array; for (let t = 0; t < a.length; t += 6) { const c = (t / 6) % nx, r = (t / 6 / nx) | 0; if (r > 4 && (c === 7 || c === 8)) continue; for (let q = 0; q < 6; q++) ix.push(a[t + q]); } g.setIndex(ix); }
  g.computeVertexNormals(); return (_geo[k] = g);
}
function tplane(w, h) { const k = `P${w}|${h}`; if (_geo[k]) return _geo[k]; const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w, u.getY(i) * h); return (_geo[k] = g); }

function skylineTexture(i, night) {
  const W = 128, H = 256, [c, x] = cvs(W, H), base = night ? ['#161a30', '#1c1c34', '#121628'][i] : ['#a89a92', '#9a9298', '#b0a294'][i];
  x.fillStyle = base; x.fillRect(0, 0, W, H);
  const cw = [10, 14, 9][i], rh = [10, 13, 8][i];
  for (let y = 8; y < H - 4; y += rh) for (let X = 5; X < W - cw; X += cw) { const on = Math.random() < 0.3; x.fillStyle = night ? (on ? ['#f0c078', '#d89a58', '#a8b8d8'][(Math.random() * 3) | 0] : '#0c1022') : (Math.random() < .2 ? '#c9bdb0' : '#857d84'); x.globalAlpha = night && on ? rand(.4, .95) : 0.7; x.fillRect(X, y, cw * 0.55, rh * 0.6); }
  x.globalAlpha = 1; return ctex(c);
}

const World = {
  group: null, disp: [], targets: [], colliders: [], upd: [], act: 1, E: 1.6,
  wind: 0, windTarget: 0, gustT: 0, gustMax: 0, gusty: false, cfg: null, time: 0, updraft: null, cat: null, transom: null, pots: [],

  clear() {
    if (this.group) { scene.remove(this.group); }
    this.disp.forEach(d => { try { d.dispose(); } catch (e) {} });
    this.disp = []; this.targets = []; this.colliders = []; this.upd = []; this.pots = [];
    this.group = null; this.updraft = null; this.cat = null; this.transom = null;
    Sfx.loop('fan', false);
  },

  build(cfg) {
    this.clear();
    this.cfg = cfg;
    const g = this.group = new THREE.Group(); scene.add(g);
    const act = this.act = cfg.act; const E = this.E = ACT_E[act];
    const night = act === 3 || cfg.night;
    applyPalette(cfg.finale ? 'finale' : (cfg.night ? 3 : act));
    this.wind = this.windTarget = cfg.wind || 0;
    this.gusty = !!cfg.gust; this.gustMax = cfg.gust || 0; this.gustT = 2.5;
    const disp = this.disp;

    // ---------------- facade wall with openings for the target windows
    const BW = 18, BH = 13.2;
    const shape = new THREE.Shape(); shape.moveTo(-BW / 2, 0); shape.lineTo(BW / 2, 0); shape.lineTo(BW / 2, BH); shape.lineTo(-BW / 2, BH); shape.lineTo(-BW / 2, 0);
    const wins = cfg.windows.map(w => Object.assign({}, w));
    wins.forEach(w => { const p = new THREE.Path(); p.moveTo(w.x - w.w / 2, w.y - w.h / 2); p.lineTo(w.x - w.w / 2, w.y + w.h / 2); p.lineTo(w.x + w.w / 2, w.y + w.h / 2); p.lineTo(w.x + w.w / 2, w.y - w.h / 2); p.lineTo(w.x - w.w / 2, w.y - w.h / 2); shape.holes.push(p); });
    const wg = new THREE.ShapeGeometry(shape); disp.push(wg);
    mesh(wg, brickMat, 0, 0, 0, g);
    // side return of the building
    box(0.6, BH, 0.6, brickMat, -BW / 2 - 0.3, BH / 2, -0.3, g); box(0.6, BH, 0.6, brickMat, BW / 2 + 0.3, BH / 2, -0.3, g);
    // stone bands, base and cornice
    box(BW + 0.4, 0.6, 0.25, stoneMat, 0, 0.3, 0.12, g); this.streaks(g, 0, 12.2, BW, 2.2); [4.33, 7.93].forEach(y => { for (let k = -2; k <= 2; k++) this.streaks(g, k * 3, y, 3, 1.2); });
    [4.45, 8.05].forEach(y => { box(BW + 0.3, 0.22, 0.26, stoneMat, 0, y, 0.13, g); box(BW + 0.3, 0.08, 0.32, stoneMat, 0, y + 0.13, 0.16, g); });
    box(BW + 0.8, 0.5, 0.7, stoneMat, 0, 12.95, 0.3, g);
    box(BW + 0.6, 0.18, 0.5, stoneMat, 0, 12.62, 0.22, g);
    for (let i = 0; i < 56; i++) box(0.16, 0.16, 0.16, stoneMat, -BW / 2 + 0.2 + i * (BW / 56), 12.45, 0.12, g);
    box(BW + 0.4, 0.9, 0.35, brickMat, 0, 13.65, 0.0, g);
    box(BW + 0.6, 0.12, 0.45, stoneMat, 0, 14.12, 0.02, g);
    // roof: water tower + antenna
    const wt = new THREE.Group(); wt.position.set(3.6, 14.1, -3); g.add(wt);
    mesh(G.cyl(1.1, 1.1, 1.8, 14), woodMat(0x7a5236, 0.85), 0, 2.0, 0, wt); mesh(G.cone(1.25, 0.9, 14), woodMat(0x4c3626, 0.85), 0, 3.35, 0, wt);
    [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]].forEach(([x, z]) => box(0.1, 1.2, 0.1, TM(0x3a2a2a), x, 0.6, z, wt));
    box(0.06, 3, 0.06, TM(0x3a2a3a), -4.5, 15.6, -2, g); box(0.8, 0.05, 0.05, TM(0x3a2a3a), -4.5, 16.6, -2, g);
    // sign: "SUNSET APTS" (painted by day, neon at night)
    const signT = night ? neonTexture('SUNSET APTS', '#ff4fa3') : signTexture('SUNSET APTS', 'EST. 1962 · NO BALL GAMES', '#2a5a6a', '#ffe9b0');
    disp.push(signT);
    const sm = night ? new THREE.MeshBasicMaterial({ map: signT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }) : std({ map: signT, roughness: 0.6 });
    disp.push(sm);
    // rooftop billboard
    mesh(G.plane(night ? 5.4 : 4.4, night ? 1.0 : 1.1), sm, 0, 14.95, -0.25, g);
    if (!night) box(4.6, 1.3, 0.08, TM(0x1b3a44), 0, 14.95, -0.32, g);
    [-1.8, 1.8].forEach(x => box(0.1, 1.2, 0.1, ironMat, x, 14.4, -0.35, g));

    // ---------------- decorative closed windows
    const rows = [2.55, 6.15, 9.75], colsX = [-5.4, -2.7, 0, 2.7, 5.4];
    const blocked = (x, y, w, h, pad = 0.5) => wins.some(t => Math.abs(t.x - x) < (t.w + w) / 2 + pad && Math.abs(t.y - y) < (t.h + h) / 2 + pad);
    rows.forEach((y, ri) => colsX.forEach((x, ci) => {
      if (ri === 0 && ci === 1) { this.door(g, x); return; }
      if (blocked(x, y, 1.3, 1.6)) return;
      this.decorWindow(g, x, y, 1.3, 1.6, night, ri * 5 + ci);
    }));
    // drainpipe where there is room
    const pipeX = [1.4, -1.4, 4.1, -4.1].find(px => !wins.some(t => Math.abs(t.x - px) < t.w / 2 + 0.45));
    if (pipeX != null) {
      mesh(G.cyl(0.075, 0.075, 12.4, 8), MT(0x6e7478, 0.5, 0.6), pipeX, 6.4, 0.18, g);
      for (let y = 1; y < 12.5; y += 1.6) box(0.24, 0.05, 0.2, MT(0x4c5054, 0.5, 0.7), pipeX, y, 0.1, g);
      mesh(G.cyl(0.13, 0.08, 0.3, 8), MT(0x6e7478, 0.5, 0.6), pipeX, 12.5, 0.2, g);
    }
    // fire escape on the left
    if (!wins.some(t => t.x - t.w / 2 < -2.2)) this.fireEscape(g);
    // decorative laundry line high on the facade (non-colliding)
    if (!cfg.laundry && act < 3 && !cfg.finale) this.laundry(g, { y: E + 4.3, z: 1.0, x0: -3.6, x1: 3.6, collide: false });

    // ---------------- street level
    const ground = mesh(tplane(200, 200), asphaltMat, 0, 0, 0, g); ground.rotation.x = -Math.PI / 2;
    box(BW + 6, 0.16, 3.0, walkMat, 0, 0.08, 1.5, g); { const q = mesh(G.plane(BW, 1.1), aoMat, 0, 0.163, 0.3, g); q.rotation.x = -Math.PI / 2; }
    box(BW + 6, 0.18, 0.18, stoneMat, 0, 0.09, 3.0, g);
    for (let i = -6; i <= 6; i++) box(1.4, 0.01, 0.14, TM(0xc9b378), i * 3, 0.011, 6.5, g);
    box(BW + 6, 0.16, 3.0, walkMat, 0, 0.08, 11.5, g);
    this.streetProps(g, night);

    // ---------------- opposite fire escape / rooftop where Leo stands (acts 2 & 3)
    if (act > 1) {
      const rm = ironMat;
      box(7, 0.07, 0.07, rm, 0, E - 0.45, 7.3, g); box(7, 0.05, 0.05, rm, 0, E - 1.0, 7.3, g);
      for (let x = -3.5; x <= 3.5; x += 0.7) box(0.05, 1.2, 0.05, rm, x, E - 1.05, 7.3, g);
      box(7, 0.08, 2.4, act === 3 ? walkMat : ironMat, 0, E - 1.65, 8.5, g);
      if (act === 3) { // rooftop extras: string lights
        for (let i = 0; i < 14; i++) { const x = -3.4 + i * 0.52; mesh(G.sph(0.05, 6, 4), BM([0xffd34d, 0xff4fa3, 0x3fe0ff][i % 3]), x, E - 0.35 + Math.sin(i * 0.9) * 0.05, 7.25, g); }
      }
    }

    // ---------------- distant skyline + clouds
    if (!TEX.sky) TEX.sky = {};
    const sk = night ? 1 : 0, skm = TEX.sky[sk] || (TEX.sky[sk] = [0, 1, 2].map(i => new THREE.MeshBasicMaterial({ map: skylineTexture(i, night), toneMapped: false })));
    for (let i = 0; i < 26; i++) { const w = rand(5, 9), h = rand(12, 34), z = -48 - rand(0, 34); const m = mesh(G.plane(1, 1), skm[i % 3], -78 + i * 6.2 + rand(-2, 2), h / 2 - 2, z, g); m.scale.set(w, h, 1); }
    // dust drifting through the sunlight
    if (!night) this.upd.push((dt) => { if (Math.random() < dt * 5) FX.glow.emit({ x: rand(-3, 3), y: this.E + rand(-0.5, 4), z: rand(1, 6), n: 1, speed: 0.12, grav: 0.01, sway: 0.15, life: 4, size: 0.022, size2: 0.022, colors: [0x8a7450] }); });

    // ---------------- target windows
    wins.forEach((w, i) => this.targetWindow(g, w, night, cfg));
    // ---------------- obstacles
    if (cfg.laundry) this.laundry(g, Object.assign({ collide: true }, cfg.laundry));
    if (cfg.cat) this.addCat(g, this.targets[cfg.cat.win || 0], cfg.cat);
    if (cfg.washer) this.addWasher(g, this.targets[0], cfg.washer);
    if (cfg.fan) this.addFan(g, this.targets[0], cfg.fan);
    this.targets.forEach(T => { this.mergeStatic(T.room.g, true); T.room.people.concat(T.room.sleeper || []).forEach(p => this.mergePerson(p)); });
    if (this.washer && cfg.washer) this.mergePerson(this.washer.man);
    this.mergeStatic(g);
    this.finish(g);
    return this;
  },
  mergePerson(P) { P.body.userData.dyn = true; [P.g, P.head].forEach(o => this.mergeStatic(o, true)); P.g.children.forEach(L => { if (L.isGroup && L !== P.head) { this.mergeStatic(L, true); L.children.forEach(f => { if (f.isGroup) this.mergeStatic(f, true); }); } }); },
  // shadow flags, reflections strength, lamp positions
  finish(g) {
    g.traverse(o => {
      if (!o.isMesh) return; const m = Array.isArray(o.material) ? o.material : [o.material], lit = m[0].isMeshStandardMaterial;
      o.receiveShadow = lit; o.castShadow = lit && !m[0].transparent && m[0].side !== THREE.BackSide;
      m.forEach(q => { if (q.isMeshStandardMaterial) q.envMapIntensity = ENV_I * (q.userData.env || 1) * (q.metalness > 0.5 ? 1.5 : 1); });
    });
    if (Ball.mat) Ball.tone();
    roomLights.forEach((l, i) => { const T = this.targets[i]; l.intensity = T ? l.userData.on : 0; if (T) { l.position.set(T.x + 0.25, T.y + 0.75, -1.35); l.color.copy(lin(T.room.type === 'aquarium' ? 0xb8e4f0 : T.golden ? 0xffd890 : 0xffca90)); } });
    sun.target.position.set(0, this.E + 1.2, 1.5); sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 20);
  },

  // bake all static facade meshes into one mesh per material (keeps draw calls low on phones)
  mergeStatic(g, nested) {
    if (nested) g.children.forEach(m => m.updateMatrix()); else g.updateMatrixWorld(true);
    const buckets = new Map();
    for (const m of g.children.slice()) {
      if (!m.isMesh || m.isInstancedMesh || m.userData.dyn || m.userData.tb || m.children.length || Array.isArray(m.material)) continue;
      const src = m.geometry;
      if (!src.attributes.uv || !src.attributes.normal) continue;
      const geo = src.index ? src.toNonIndexed() : src.clone();
      geo.applyMatrix4(m.matrix);
      let b = buckets.get(m.material); if (!b) buckets.set(m.material, b = []);
      b.push(geo); g.remove(m);
    }
    buckets.forEach((geos, mat) => {
      let n = 0; geos.forEach(q => n += q.attributes.position.count);
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
      let o = 0;
      geos.forEach(q => { pos.set(q.attributes.position.array, o * 3); nor.set(q.attributes.normal.array, o * 3); uv.set(q.attributes.uv.array, o * 2); o += q.attributes.position.count; q.dispose(); });
      const mg = new THREE.BufferGeometry();
      mg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); mg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); mg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      mg.computeBoundingSphere();
      this.disp.push(mg);
      g.add(new THREE.Mesh(mg, mat));
    });
  },

  ao(g, x, y, w, h) { mesh(G.plane(w, h), aoMat, x, y, 0.004, g); },
  // same shadow around an opening, leaving the hole itself clear
  aoFrame(g, x, y, w, h, pad) {
    const W = w + pad * 2, H = h + pad * 2;
    [[-W / 2, -H / 2, pad, H], [w / 2, -H / 2, pad, H], [-w / 2, h / 2, w, pad], [-w / 2, -H / 2, w, pad]].forEach(([a, b, c, d]) => {
      const q = new THREE.PlaneGeometry(c, d), u = q.attributes.uv; this.disp.push(q);
      for (let i = 0; i < 4; i++) u.setXY(i, (a + W / 2 + u.getX(i) * c) / W, (b + H / 2 + u.getY(i) * d) / H);
      mesh(q, aoMat, x + a + c / 2, y + b + d / 2, 0.004, g);
    });
  },
  streaks(g, x, y, w, h) { mesh(G.plane(w, h), streakMat, x, y - h / 2, 0.007, g); },

  door(g, x) {
    box(1.5, 2.6, 0.12, stoneMat, x, 1.3, 0.04, g);
    box(1.1, 2.2, 0.06, woodMat(0x5c3420), x, 1.15, 0.1, g); mesh(G.sph(0.045, 12, 8), MT(0xd0a040, 0.25, 1), x + 0.42, 1.1, 0.17, g); this.ao(g, x, 1.4, 2.0, 3.0);
    box(0.5, 0.9, 0.04, paneMats[NIGHT ? 'lit' : 'dark'], x, 1.6, 0.14, g);
    box(1.8, 0.12, 0.8, stoneMat, x, 0.22, 0.4, g); box(1.8, 0.12, 0.5, stoneMat, x, 0.34, 0.25, g);
    const aw = box(1.9, 0.1, 0.9, fabricMat(0x9c2c34), x, 2.75, 0.5, g); aw.rotation.x = 0.35;
    const st = signTexture('SUNSET', null, '#1b0f22', '#ffd34d'); this.disp.push(st);
    const m = std({ map: st, roughness: 0.6 }); this.disp.push(m);
    mesh(G.plane(1.3, 0.32), m, x, 2.5, 0.96, g);
  },

  decorWindow(g, x, y, w, h, night, seed) {
    const r = (seed * 9301 + 49297) % 233280 / 233280;
    const lit = night ? r < 0.55 : r < 0.1;
    this.ao(g, x, y, w + 0.9, h + 0.95);
    [-1, 1].forEach(d => box(0.12, h + 0.1, 0.09, stoneMat, x + d * (w / 2 + 0.06), y, 0.045, g));
    mesh(G.plane(w, h), paneMats[lit ? 'lit' : r > 0.66 ? 'blinds' : r > 0.3 ? 'curtain' : 'dark'], x, y, 0.012, g);
    // double-hung sash: outer frame, meeting rail, glazing bar
    const f = frameMat;
    [-1, 1].forEach(d => box(0.07, h, 0.05, f, x + d * (w / 2 - 0.035), y, 0.035, g));
    box(w, 0.07, 0.05, f, x, y + h / 2 - 0.035, 0.035, g); box(w, 0.09, 0.06, f, x, y - h / 2 + 0.045, 0.04, g); box(w - 0.1, 0.05, 0.05, f, x, y + 0.02, 0.045, g); box(0.03, h - 0.1, 0.03, f, x, y, 0.03, g);
    box(w + 0.42, 0.11, 0.3, stoneMat, x, y - h / 2 - 0.075, 0.13, g);
    this.streaks(g, x, y - h / 2 - 0.13, w + 0.5, 0.95);
    box(w + 0.4, 0.24, 0.12, stoneMat, x, y + h / 2 + 0.14, 0.06, g);
    box(0.2, 0.29, 0.17, stoneMat, x, y + h / 2 + 0.16, 0.085, g);
    if (r < 0.35) this.flowerBox(g, x, y - h / 2 - 0.02, w * 0.82, seed);
    else if (r < 0.6) { // window air conditioner
      const X = x + 0.1, Y = y - h / 2 - 0.42;
      box(0.75, 0.46, 0.5, TM(0xb9b6ac, { roughness: 0.55 }), X, Y, 0.28, g);
      box(0.62, 0.34, 0.01, TM(0x2a2a2a), X, Y, 0.531, g);
      for (let k = 0; k < 9; k++) box(0.62, 0.012, 0.03, TM(0xa5a298, { roughness: 0.5 }), X, Y - 0.15 + k * 0.038, 0.54, g);
      [-0.3, 0.3].forEach(q => { const b = box(0.03, 0.4, 0.03, ironMat, X + q, Y - 0.3, 0.2, g); b.rotation.x = 0.8; });
      this.streaks(g, X, Y - 0.22, 0.9, 1.3);
    }
  },
  leafGeo() {
    if (_geo.leaf) return _geo.leaf;
    const g = new THREE.PlaneGeometry(0.07, 0.13, 2, 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const yy = p.getY(i) / 0.065; p.setX(i, p.getX(i) * (yy > 0.5 ? 0.15 : yy < -0.5 ? 0.35 : 1)); p.setZ(i, -Math.abs(p.getX(i)) * 0.5 - yy * yy * 0.015); }
    g.computeVertexNormals(); return (_geo.leaf = g);
  },
  // leaves and blossoms around a point
  plant(g, x, y, z, rx, ry, rz, n, bloom) {
    const lg = this.leafGeo(), greens = [0x4d7a35, 0x3c662c, 0x5f8a40, 0x35592a].map(c => TM(c, { side: THREE.DoubleSide, roughness: 0.6 }));
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, q = Math.sqrt(Math.random()), v = Math.random(), m = mesh(lg, greens[i & 3], x + Math.cos(a) * rx * q, y + v * ry, z + Math.sin(a) * rz * q, g); m.rotation.set(rand(-0.9, 0.9), a, rand(-0.9, 0.9)); m.scale.setScalar(rand(0.8, 1.5)); }
    for (let i = 0; i < (bloom ? n / 5 : 0); i++) { const a = Math.random() * TAU, q = Math.random(), X = x + Math.cos(a) * rx * q, Y = y + ry * rand(0.75, 1.15), Z = z + Math.sin(a) * rz * q, c = TM(pick(bloom), { roughness: 0.7 }); for (let k = 0; k < 5; k++) { const t = k / 5 * TAU; mesh(G.sph(0.017, 6, 5), c, X + Math.cos(t) * 0.02, Y + Math.sin(t) * 0.02, Z + 0.02, g); } mesh(G.sph(0.012, 6, 5), TM(0xe0b030), X, Y, Z + 0.032, g); }
  },
  flowerBox(g, x, y, w, seed) {
    box(w, 0.2, 0.22, woodMat(0x6a4a30, 0.8), x, y + 0.02, 0.2, g); box(w - 0.04, 0.02, 0.18, TM(0x2e2018), x, y + 0.12, 0.2, g);
    const col = [[0xc8384a, 0xe06a78], [0xe8c040, 0xf0e8d8], [0x8a5ab0, 0xd8a0d0]][seed % 3];
    for (let k = -2; k <= 2; k++) this.plant(g, x + k * w * 0.2, y + 0.11, 0.21, 0.14, 0.17, 0.1, 13, col);
  },

  fireEscape(g) {
    const m = ironMat;
    [4.45, 8.05, 11.6].forEach(y => {
      box(2.0, 0.06, 1.0, m, -4.4, y + 0.12, 0.55, g);
      box(2.0, 0.05, 0.05, m, -4.4, y + 1.0, 1.05, g); box(2.0, 0.04, 0.04, m, -4.4, y + 0.55, 1.05, g);
      for (let x = -5.4; x <= -3.4; x += 0.4) box(0.035, 0.9, 0.035, m, x, y + 0.57, 1.05, g);
      box(0.04, 0.9, 1.0, m, -3.42, y + 0.57, 0.55, g);
    });
    [[4.57, 8.17], [8.17, 11.72]].forEach(([a, b]) => { const L = Math.hypot(1.6, b - a); const s = box(0.5, L, 0.05, m, -4.4, (a + b) / 2, 0.8, g); s.rotation.z = Math.atan2(1.6, b - a); });
  },

  streetProps(g, night) {
    // lamp post
    const lp = new THREE.Group(); lp.position.set(-2.9, 0, 2.6); g.add(lp);
    mesh(G.cyl(0.07, 0.1, 4.2, 8), ironMat, 0, 2.1, 0, lp); box(0.8, 0.06, 0.06, ironMat, 0.35, 4.15, 0, lp);
    mesh(G.cone(0.22, 0.28, 10, true), ironMat, 0.7, 4.05, 0, lp);
    mesh(G.sph(0.13, 10, 8), BM(night ? 0xfff0b0 : 0xd8d0c0), 0.7, 3.93, 0, lp);
    if (night) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX_SOFT, color: 0xffd890, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.8, depthWrite: false })); s.scale.set(2.4, 2.4, 1); s.position.set(0.7, 3.9, 0); lp.add(s); this.disp.push(s.material); }
    // fire hydrant
    const hy = new THREE.Group(); hy.position.set(2.5, 0.16, 2.2); g.add(hy);
    const hb = mesh(G.cyl(0.13, 0.15, 0.5, 10), TM(0xb0302a, { roughness: 0.42 }), 0, 0.25, 0, hy);
    mesh(G.sph(0.13, 10, 8), TM(0xb0302a, { roughness: 0.42 }), 0, 0.52, 0, hy); mesh(G.cyl(0.05, 0.05, 0.36, 8), TM(0x8f2622, { roughness: 0.42 }), 0, 0.33, 0, hy).rotation.z = Math.PI / 2;
    // the sawed-off hoop: Mr. Vance's crime scene
    const st = new THREE.Group(); st.position.set(1.3, 0.16, 2.4); g.add(st);
    const pole = mesh(G.cyl(0.09, 0.09, 0.9, 10), MT(0x49607e, 0.45, 0.6), 0, 0.45, 0, st);
    mesh(G.cyl(0.095, 0.095, 0.04, 10), MT(0xd8d8e0, 0.25, 1), 0, 0.91, 0, st).rotation.z = 0.2;
    const bb = makeHoop(false, 0.8); bb.position.set(0.9, 0.05, 0.2); bb.rotation.set(-1.25, 0.4, 0.1); st.add(bb);
    const sgnT = signTexture('NO HOOPS', 'BY ORDER OF THE HOA', '#ffffff', '#e0204a'); this.disp.push(sgnT);
    const sgM = std({ map: sgnT, roughness: 0.55 }); this.disp.push(sgM);
    const sgp = mesh(G.plane(0.9, 0.24), sgM, 0, 0.65, 0.1, st); sgp.rotation.z = -0.12;
    // trash can & a few kids' chalk marks
    const tc = mesh(G.cyl(0.25, 0.22, 0.7, 12), MT(0x6a7470, 0.42, 0.7), -1.6, 0.51, 2.3, g);
    mesh(G.cyl(0.27, 0.27, 0.06, 12), MT(0x5a6460, 0.42, 0.7), -1.6, 0.88, 2.3, g);
  },

  // ---------------------------------------------------------------- target windows
  targetWindow(g, w, night, cfg) {
    const disp0 = this.disp;
    const x0 = w.x - w.w / 2, x1 = w.x + w.w / 2, y0 = w.y - w.h / 2, y1 = w.y + w.h / 2;
    const gold = !!w.golden;
    const trim = gold ? MT(0xffb52a, 0.22, 1) : frameMat;
    this.aoFrame(g, w.x, w.y, w.w, w.h, 0.5); this.streaks(g, w.x, y0 - 0.14, w.w + 0.6, 1.1);
    // reveal (jambs) so the opening has depth
    const jm = TM(0xcfc6b6);
    box(0.12, w.h + 0.24, 0.42, jm, x0 - 0.06, w.y, -0.2, g); box(0.12, w.h + 0.24, 0.42, jm, x1 + 0.06, w.y, -0.2, g);
    box(w.w + 0.24, 0.12, 0.42, jm, w.x, y1 + 0.06, -0.2, g); box(w.w + 0.24, 0.12, 0.42, jm, w.x, y0 - 0.06, -0.2, g);
    // trim, sill, lintel
    box(w.w + 0.3, 0.12, 0.1, trim, w.x, y1 + 0.06, 0.05, g); box(0.12, w.h, 0.1, trim, x0 - 0.06, w.y, 0.05, g); box(0.12, w.h, 0.1, trim, x1 + 0.06, w.y, 0.05, g);
    const sill = box(w.w + 0.5, 0.14, 0.42, gold ? trim : stoneMat, w.x, y0 - 0.07, 0.17, g);
    box(w.w + 0.44, 0.24, 0.16, gold ? trim : stoneMat, w.x, y1 + 0.24, 0.08, g);
    box(0.26, 0.3, 0.2, gold ? trim : stoneMat, w.x, y1 + 0.28, 0.12, g);
    // raised sash (the window is open from below)
    box(w.w, 0.08, 0.08, trim, w.x, y1 - 0.04, -0.3, g);
    if (!w.pots) { const pm = std({ color: 0x9ab4c0, transparent: true, opacity: 0.22, roughness: 0.03 }); pm.userData.env = 3; disp0.push(pm); const p0 = mesh(G.plane(w.w, 0.17), pm, w.x, y1 - 0.13, -0.27, g); p0.renderOrder = 2; box(w.w, 0.05, 0.05, trim, w.x, y1 - 0.225, -0.28, g); }
    // interior room
    const room = makeRoom(w, g, this.disp, night);
    // curtains
    const curtains = [];
    const ccol = gold ? 0xd8a838 : pick([0x9c3a40, 0x5a8a80, 0xc49448, 0x6c6490, 0xd8cdb8]);
    const cmat = fabricMat(ccol, { side: THREE.DoubleSide, emissive: lin(ccol).multiplyScalar(night ? 0.34 : 0.26) }); // glows with the lamp behind it
    box(w.w + 0.2, 0.04, 0.04, MT(0xb8924a, 0.3, 1), w.x, y1 - 0.12, -0.42, g);
    [-1, 1].forEach(sd => {
      const cw = w.w * 0.17, ch = w.h * 0.92;
      const geo = new THREE.PlaneGeometry(cw, ch, 18, 9); this.disp.push(geo);
      const cm = mesh(geo, cmat, w.x + sd * (w.w / 2 - cw / 2 - 0.02), y1 - 0.14 - ch / 2, -0.44, g); cm.userData.dyn = true;
      const base = Float32Array.from(geo.attributes.position.array);
      curtains.push({ m: cm, geo, base, cw, ch, sd, ph: Math.random() * 6 });
    });
    const T = { x: w.x, y: w.y, w: w.w, h: w.h, x0, x1, y0, y1, pts: w.pts || 100, golden: gold, room, curtains, blockL: 0, blockR: 0, boss: w.room === 'vault' };
    this.colliders.push({ kind: 'sill', min: V3(x0 - 0.25, y0 - 0.14, -0.04), max: V3(x1 + 0.25, y0, 0.38), e: 0.45, target: T });
    // golden window sparkle
    if (gold) this.upd.push((dt) => { if (Math.random() < dt * 6) FX.glow.emit({ x: rand(x0, x1), y: rand(y0, y1 + 0.3), z: 0.2, n: 1, speed: 0.3, grav: -0.2, life: 0.8, size: 0.14, colors: [0xffe680, 0xffffff] }); });
    // pots on the sill (level 3)
    if (w.pots) {
      const spots = w.pots === 1 ? [x1 - 0.24] : [x0 + 0.24, x1 - 0.24];
      spots.forEach(px => {
        const pg = new THREE.Group(); pg.position.set(px, y0, 0.2); g.add(pg);
        const clay = std({ color: 0xa85a38, roughness: 0.85 }); disp0.push(clay);
        mesh(G.lathe('pot', [[0, 0], [0.13, 0], [0.145, 0.06], [0.185, 0.28], [0.21, 0.29], [0.215, 0.36], [0.19, 0.365], [0.18, 0.31], [0, 0.3]], 22), clay, 0, 0, 0, pg);
        mesh(G.cyl(0.18, 0.18, 0.01, 18), TM(0x2a1c14, { roughness: 1 }), 0, 0.32, 0, pg);
        this.plant(pg, 0, 0.33, 0, 0.19, 0.26, 0.19, 42, pick([[0xc8384a, 0xe88090], [0xe8c040, 0xf4ecd8], [0xd070a0, 0xf0c0d8]]));
        this.mergeStatic(pg, true);
        const col = { kind: 'pot', min: V3(px - 0.22, y0, 0.0), max: V3(px + 0.22, y0 + 0.66, 0.42), e: 0, pass: true, mesh: pg, alive: true };
        this.colliders.push(col); this.pots.push(col);
      });
    }
    // shutters
    if (cfg.shutters && (cfg.shutters.win == null || cfg.shutters.win === this.targets.length)) this.addShutters(g, T, cfg.shutters);
    // boss: glass transom above the window
    if (T.boss) {
      const tg = new THREE.Group(); g.add(tg);
      box(w.w + 0.3, 0.6, 0.06, frameMat, w.x, y1 + 0.75, 0.04, tg);
      const gm = std({ color: 0xa8c8d4, transparent: true, opacity: 0.5, roughness: 0.03 }); gm.userData.env = 3; disp0.push(gm);
      for (let k = 0; k < 3; k++) box(w.w / 3 - 0.08, 0.44, 0.03, gm, x0 + (k + 0.5) * w.w / 3, y1 + 0.75, 0.08, tg);
      this.transom = tg;
    }
    this.targets.push(T);
  },

  addShutters(g, T, o) {
    const mat = o.steel ? steelMat : pick(louverMats);
    const mk = (sd) => {
      const pv = new THREE.Group(); pv.position.set(sd < 0 ? T.x0 : T.x1, T.y, 0.07); g.add(pv);
      const p = box(T.w / 2, T.h + 0.04, 0.06, mat, -sd * T.w / 4, 0, 0, pv);
      box(0.05, 0.12, 0.08, ironMat, -sd * 0.03, T.h * 0.3, 0, pv); box(0.05, 0.12, 0.08, ironMat, -sd * 0.03, -T.h * 0.3, 0, pv);
      return pv;
    };
    const L = mk(-1), R = mk(1);
    const S = { period: o.period || 2.5, cmax: o.max || 0.75, phase: 0, c: 0, last: 0, speedUp: 1, steel: !!o.steel };
    T.shutter = S;
    this.upd.push((dt, t) => {
      S.phase = (S.phase + dt * S.speedUp / S.period) % 1;
      const ph = S.phase;
      let c;
      if (ph < 0.3) c = 0; else if (ph < 0.45) c = smooth((ph - 0.3) / 0.15); else if (ph < 0.8) c = 1; else if (ph < 0.95) c = 1 - smooth((ph - 0.8) / 0.15); else c = 0;
      const stage = ph < 0.3 ? 0 : ph < 0.45 ? 1 : ph < 0.8 ? 2 : 3;
      if (stage !== S.last) { if (stage === 1 || stage === 3) { if (o.steel) Sfx.zap(); else Sfx.creak(); } if (stage === 2) { if (o.steel) Sfx.steel(); else Sfx.wood(); } S.last = stage; }
      S.c = c * S.cmax;
      const phi = (1 - S.c) * 2.85;
      L.rotation.y = -phi; R.rotation.y = phi;
      const b = (T.w / 2) * Math.max(0, Math.cos(phi));
      T.blockL = b; T.blockR = b;
    });
  },

  laundry(g, o) {
    const x0 = o.x0 == null ? -3.2 : o.x0, x1 = o.x1 == null ? 3.2 : o.x1, y = o.y, z = o.z;
    const line = mesh(G.cyl(0.012, 0.012, x1 - x0, 4), TM(0xd8ceb8), (x0 + x1) / 2, y, z, g); line.rotation.z = Math.PI / 2;
    box(0.1, 0.1, z + 0.1, TM(0x3a2a2a), x0, y, z / 2, g); box(0.1, 0.1, z + 0.1, TM(0x3a2a2a), x1, y, z / 2, g);
    const colors = [0xb84a50, 0x5a88a8, 0xd8b458, 0x7a9a68, 0xf0ece4, 0x9a86a8, 0xc87844];
    const items = [];
    const n = o.n || 6; const span = x1 - x0;
    for (let i = 0; i < n; i++) {
      const px = x0 + span * (i + 0.5) / n + rand(-0.1, 0.1);
      const pv = new THREE.Group(); pv.position.set(px, y, z); g.add(pv);
      const type = i % 3, m = fabricMat(pick(colors), { side: THREE.DoubleSide }), jeans = fabricMat(0x3a5478, { side: THREE.DoubleSide });
      let hw, hh;
      if (type === 0) { hw = 0.6; hh = 0.66; mesh(clothGeo('shirt'), m, 0, 0, 0, pv); }
      else if (type === 1) { hw = 0.44; hh = 0.78; mesh(clothGeo('jeans'), jeans, 0, 0, 0, pv); }
      else { hw = 0.32; hh = 0.4; const q = mesh(clothGeo('towel'), m, 0, 0, 0, pv); q.scale.set(1, 0.95, 1); }
      box(0.04, 0.06, 0.05, woodMat(0xc8a070), -hw * 0.35, 0, 0.02, pv); box(0.04, 0.06, 0.05, woodMat(0xc8a070), hw * 0.35, 0, 0.02, pv);
      const it = { pv, hw, hh, ph: Math.random() * 6, swing: 0, sv: 0 };
      items.push(it);
      if (o.collide) {
        it.col = { kind: 'laundry', min: V3(), max: V3(), e: 0, absorb: true, item: it };
        this.colliders.push(it.col);
      }
    }
    this.upd.push((dt, t) => {
      const wnd = this.wind;
      items.forEach((it, i) => {
        it.sv += (-it.swing * 18 - it.sv * 2.5) * dt; it.swing += it.sv * dt;
        it.pv.rotation.x = Math.sin(t * 1.9 + it.ph) * 0.16 + it.swing;
        it.pv.rotation.z = -wnd * 0.07 + Math.sin(t * 2.6 + it.ph) * (0.06 + Math.abs(wnd) * 0.04);
        it.pv.position.y = y - Math.abs(Math.sin((i + 0.5) / items.length * Math.PI)) * 0.05;
        if (it.col) {
          const sx = it.pv.position.x + Math.sin(-it.pv.rotation.z) * it.hh * 0.5, sz = it.pv.position.z + Math.sin(it.pv.rotation.x) * it.hh * 0.5;
          it.col.min.set(sx - it.hw / 2, y - it.hh, sz - 0.12); it.col.max.set(sx + it.hw / 2, y, sz + 0.12);
        }
      });
    });
  },

  addCat(g, T, o) {
    const C = makeCat(); this.cat = C;
    C.g.position.set(T.x, T.y0, 0.19); g.add(C.g);
    C.minX = -T.w / 2 + 0.1; C.maxX = T.w / 2 - 0.1; C.speed = o.speed || 0.55; C.x = rand(C.minX, C.maxX);
    const col = { kind: 'cat', min: V3(), max: V3(), e: 0.8, cat: C };
    this.colliders.push(col);
    this.upd.push((dt, t) => {
      C.update(dt, t);
      C.g.position.x = T.x + C.x;
      const s = 1.25, cx = C.g.position.x + C.dir * 0.05;
      col.min.set(cx - 0.42 * s, T.y0, 0.0); col.max.set(cx + 0.42 * s, T.y0 + 0.58 * s, 0.42);
    });
    if (Math.random() < 1) this.upd.push((dt, t) => { if (C.swat <= 0 && Math.random() < dt * 0.08) Sfx.meow(false); });
  },

  addWasher(g, T, o) {
    const P = new THREE.Group(); g.add(P);
    const deckY = T.y0 - 0.55;
    const m = MT(0xa0a6ac, 0.42, 0.85), y = TM(0xd8a030, { roughness: 0.45 });
    box(2.3, 0.08, 0.6, m, 0, 0, 0, P);
    const plateT = signTexture('SQUEAKY CLEAN CO.', 'HOA APPROVED', '#ffd34d', '#1b0f22'); this.disp.push(plateT);
    const pm = std({ map: plateT, roughness: 0.55 }); this.disp.push(pm);
    mesh(G.box(2.3, 0.42, 0.04), pm, 0, 0.25, 0.3, P);
    box(2.3, 0.05, 0.05, y, 0, 0.95, 0.3, P);
    [-1.12, 0, 1.12].forEach(x => box(0.05, 0.95, 0.05, y, x, 0.48, 0.3, P));
    [-1.0, 1.0].forEach(x => box(0.025, 16, 0.025, ironMat, x, 8, 0, P));
    const W = makePerson({ hat: 'cap', color: 0x3a3a5a }); W.g.position.set(0.3, 0.04, 0); W.base = 0.04; P.add(W.g);
    const pole = box(0.04, 1.4, 0.04, MT(0xd0d4d8, 0.25, 1), 0.55, 1.2, 0.05, W.g); pole.rotation.z = -0.5;
    mesh(G.cyl(0.13, 0.11, 0.22, 10), TM(0x3f7f9c, { roughness: 0.4 }), -0.6, 0.15, 0, P);
    const plat = { kind: 'washer', min: V3(), max: V3(), e: 0.55 }, man = { kind: 'washer', min: V3(), max: V3(), e: 0.55 };
    this.colliders.push(plat, man);
    const S = { amp: o.amp || 1.9, speed: o.speed || 0.9, t: Math.random() * 6, man: W };
    this.washer = S;
    this.upd.push((dt, t) => {
      S.t += dt * S.speed;
      const px = T.x + Math.sin(S.t) * S.amp;
      P.position.set(px, deckY, 0.8);
      P.rotation.z = Math.sin(S.t * 2) * 0.02;
      W.update(dt, t);
      plat.min.set(px - 1.18, deckY - 0.06, 0.45); plat.max.set(px + 1.18, deckY + 1.0, 1.15);
      const mx = px + 0.3; man.min.set(mx - 0.3, deckY, 0.55); man.max.set(mx + 0.3, deckY + 1.45, 1.05);
    });
  },

  addFan(g, T, o) {
    const bx = T.x1 + 1.05, by = T.y0 - 0.25;
    box(1.5, 0.14, 1.3, stoneMat, bx, by, 0.65, g);
    const rm = ironMat;
    box(1.5, 0.05, 0.05, rm, bx, by + 0.85, 1.28, g); for (let x = -0.7; x <= 0.7; x += 0.35) box(0.04, 0.85, 0.04, rm, bx + x, by + 0.45, 1.28, g);
    const F = new THREE.Group(); F.position.set(bx - 0.1, by + 0.07, 0.65); g.add(F);
    mesh(G.cyl(0.3, 0.35, 0.08, 14), TM(0x3a3a4a), 0, 0.04, 0, F); mesh(G.cyl(0.05, 0.05, 0.9, 8), MT(0x8a9098, 0.35, 0.9), 0, 0.5, 0, F);
    const head = new THREE.Group(); head.position.y = 1.0; F.add(head);
    const tilt = new THREE.Group(); tilt.rotation.x = -0.75; head.add(tilt);
    mesh(G.cyl(0.14, 0.16, 0.3, 12), TM(0x3f7f9c, { roughness: 0.4 }), 0, 0, -0.18, tilt).rotation.x = Math.PI / 2;
    const cage = mesh(G.tor(0.5, 0.03, 6, 26), MT(0xc8ced4, 0.25, 1), 0, 0, 0.05, tilt); const cage2 = mesh(G.tor(0.5, 0.03, 6, 26), MT(0xc8ced4, 0.25, 1), 0, 0, 0.2, tilt);
    for (let i = 0; i < 8; i++) box(0.02, 1.0, 0.02, MT(0xc8ced4, 0.25, 1), 0, 0, 0.2, tilt).rotation.z = i * Math.PI / 8;
    const blades = new THREE.Group(); blades.position.z = 0.12; tilt.add(blades);
    for (let i = 0; i < 3; i++) { const b = box(0.2, 0.42, 0.02, TM(0x3f7f9c, { roughness: 0.4 }), 0, 0.24, 0, new THREE.Group()); const holder = b.parent; holder.rotation.z = i * TAU / 3; blades.add(holder); b.rotation.y = 0.4; }
    const vs = signTexture('PROPERTY OF', 'A. VANCE · DO NOT TOUCH', '#e0204a', '#ffffff'); this.disp.push(vs);
    const vm = std({ map: vs, roughness: 0.55 }); this.disp.push(vm);
    mesh(G.plane(0.9, 0.24), vm, bx, by + 0.55, 1.31, g);
    const strength = o.strength || 6;
    const zone = { x0: T.x - 1.6, x1: T.x1 + 0.6, y0: T.y0 - 3.5, y1: T.y1 + 2.0, z0: -0.2, z1: 3.2 };
    this.updraft = (p, acc, t) => {
      if (p.x > zone.x0 && p.x < zone.x1 && p.y > zone.y0 && p.y < zone.y1 && p.z > zone.z0 && p.z < zone.z1) acc.y += strength * (0.75 + 0.25 * Math.sin(t * 1.3));
    };
    this.colliders.push({ kind: 'fan', min: V3(bx - 0.75, by - 0.07, 0.0), max: V3(bx + 0.75, by + 1.6, 1.3), e: 0.5 });
    Sfx.loop('fan', true);
    this.upd.push((dt, t) => {
      blades.rotation.z += dt * 28;
      head.rotation.y = Math.sin(t * 0.9) * 0.6 + 0.35;
      if (Math.random() < dt * 22) FX.soft.emit({ x: rand(zone.x0, zone.x1), y: zone.y0 + rand(0, 2), z: rand(0.3, 2.5), n: 1, speed: 0.1, up: 4.5, grav: -1, life: 1.0, size: 0.05, size2: 0.02, colors: [0xffffff, 0xd8f4ff] });
    });
  },

  resetShot() {
    this.pots.forEach(p => { p.alive = true; p.mesh.visible = true; });
    this.targets.forEach(T => T.room.reset());
  },

  update(dt, t) {
    this.time += dt;
    if (this.gusty) {
      this.gustT -= dt;
      if (this.gustT <= 0) {
        this.gustT = rand(2.6, 4.2);
        const old = this.windTarget;
        this.windTarget = rand(-this.gustMax, this.gustMax);
        if (Math.abs(this.windTarget) < this.gustMax * 0.35) this.windTarget = Math.sign(this.windTarget || 1) * this.gustMax * rand(0.4, 1);
        if (Math.abs(this.windTarget - old) > 1) { const el = $('wind'); el.classList.remove('gust'); void el.offsetWidth; el.classList.add('gust'); }
      }
      this.wind = lerp(this.wind, this.windTarget, 1 - Math.exp(-dt * 1.6));
    }
    const wnd = this.wind;
    this.targets.forEach((T, ti) => {
      T.room.update(dt, t);
      T.puff = (T.puff || 0) * Math.exp(-dt * 2.6); T.flash = (T.flash || 0) * Math.exp(-dt * 5);
      if (ti < 2) roomLights[ti].intensity = roomLights[ti].userData.on * (1 + T.flash * 0.9) * (T.room.tv && T.room.tv.mode ? rand(0.5, 1.1) : 1);
      T.curtains.forEach(c => {
        const pos = c.geo.attributes.position, b = c.base;
        for (let i = 0; i < pos.count; i++) {
          const bx = b[i * 3], by = b[i * 3 + 1];
          const s = clamp((c.ch / 2 - by) / c.ch, 0, 1);
          const flutter = Math.sin(t * (2.4 + Math.abs(wnd) * 1.4) + bx * 7 + by * 3 + c.ph);
          pos.array[i * 3] = bx + wnd * 0.09 * s * s + flutter * 0.015 * s * (0.5 + Math.abs(wnd));
          pos.array[i * 3 + 2] = s * s * (0.05 + Math.abs(wnd) * 0.11) * (1 + 0.5 * flutter) - s * T.puff * 0.42 * (1 + 0.6 * Math.sin(t * 16 + bx * 8)) + Math.sin(bx / c.cw * 30 + by * 0.6 + c.ph) * (0.016 + 0.014 * s);
        }
        pos.needsUpdate = true;
        c.geo.computeVertexNormals();
      });
    });
    this.upd.forEach(f => f(dt, t));
  }
};

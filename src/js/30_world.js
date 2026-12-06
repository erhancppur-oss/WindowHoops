// =====================================================================
//  World: the Sunset Apartments facade, street, and level obstacles
// =====================================================================
const ACT_E = { 1: 1.6, 2: 5.2, 3: 8.8 };   // Leo's eye height per act (street / fire escape / rooftop across)
const BALL_R = 0.17;
let brickMat = null, stoneMat = null, asphaltMat = null, louverMats = null, steelMat = null;
function initSharedMats() {
  brickMat = new THREE.MeshToonMaterial({ color: 0xffffff, map: brickTexture(), gradientMap: GRAD });
  stoneMat = new THREE.MeshToonMaterial({ color: 0xffffff, map: stoneTexture(), gradientMap: GRAD });
  asphaltMat = new THREE.MeshToonMaterial({ color: 0xffffff, map: asphaltTexture(), gradientMap: GRAD });
  louverMats = [0x3a8a6a, 0x3a6aa0, 0xa04a3a].map(c => { const col = '#' + new THREE.Color(c).getHexString(); return new THREE.MeshToonMaterial({ map: louverTexture(col, '#1b0f22'), gradientMap: GRAD }); });
  steelMat = new THREE.MeshToonMaterial({ map: steelShutterTexture(), gradientMap: GRAD });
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
    box(BW + 0.4, 0.6, 0.25, stoneMat, 0, 0.3, 0.12, g);
    [4.45, 8.05].forEach(y => { box(BW + 0.3, 0.22, 0.26, stoneMat, 0, y, 0.13, g); box(BW + 0.3, 0.08, 0.32, stoneMat, 0, y + 0.13, 0.16, g); });
    box(BW + 0.8, 0.5, 0.7, stoneMat, 0, 12.95, 0.3, g);
    box(BW + 0.6, 0.18, 0.5, stoneMat, 0, 12.62, 0.22, g);
    for (let i = 0; i < 56; i++) box(0.16, 0.16, 0.16, stoneMat, -BW / 2 + 0.2 + i * (BW / 56), 12.45, 0.12, g);
    box(BW + 0.4, 0.9, 0.35, brickMat, 0, 13.65, 0.0, g);
    box(BW + 0.6, 0.12, 0.45, stoneMat, 0, 14.12, 0.02, g);
    // roof: water tower + antenna
    const wt = new THREE.Group(); wt.position.set(3.6, 14.1, -3); g.add(wt);
    mesh(G.cyl(1.1, 1.1, 1.8, 14), TM(0x8a5a3a), 0, 2.0, 0, wt); mesh(G.cone(1.25, 0.9, 14), TM(0x5a3a2a), 0, 3.35, 0, wt);
    [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]].forEach(([x, z]) => box(0.1, 1.2, 0.1, TM(0x3a2a2a), x, 0.6, z, wt));
    box(0.06, 3, 0.06, TM(0x3a2a3a), -4.5, 15.6, -2, g); box(0.8, 0.05, 0.05, TM(0x3a2a3a), -4.5, 16.6, -2, g);
    // sign: "SUNSET APTS" (painted by day, neon at night)
    const signT = night ? neonTexture('SUNSET APTS', '#ff4fa3') : signTexture('SUNSET APTS', 'EST. 1962 · NO BALL GAMES', '#2a5a6a', '#ffe9b0');
    disp.push(signT);
    const sm = night ? new THREE.MeshBasicMaterial({ map: signT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }) : new THREE.MeshToonMaterial({ map: signT, gradientMap: GRAD });
    disp.push(sm);
    // rooftop billboard
    mesh(G.plane(night ? 5.4 : 4.4, night ? 1.0 : 1.1), sm, 0, 14.95, -0.25, g);
    if (!night) box(4.6, 1.3, 0.08, TM(0x1b3a44), 0, 14.95, -0.32, g);
    [-1.8, 1.8].forEach(x => box(0.1, 1.2, 0.1, TM(0x2a2330), x, 14.4, -0.35, g));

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
      mesh(G.cyl(0.075, 0.075, 12.4, 8), TM(0x6a7a8a), pipeX, 6.4, 0.18, g);
      for (let y = 1; y < 12.5; y += 1.6) box(0.24, 0.05, 0.2, TM(0x4a5a6a), pipeX, y, 0.1, g);
      mesh(G.cyl(0.13, 0.08, 0.3, 8), TM(0x6a7a8a), pipeX, 12.5, 0.2, g);
    }
    // fire escape on the left
    if (!wins.some(t => t.x - t.w / 2 < -2.2)) this.fireEscape(g);
    // decorative laundry line high on the facade (non-colliding)
    if (!cfg.laundry && act < 3 && !cfg.finale) this.laundry(g, { y: E + 4.3, z: 1.0, x0: -3.6, x1: 3.6, collide: false });

    // ---------------- street level
    const ground = mesh(G.plane(200, 200), asphaltMat, 0, 0, 0, g); ground.rotation.x = -Math.PI / 2;
    box(BW + 6, 0.16, 3.0, TM(0xb8a8a0), 0, 0.08, 1.5, g);
    box(BW + 6, 0.18, 0.18, TM(0x8a7a80), 0, 0.09, 3.0, g);
    for (let i = -6; i <= 6; i++) box(1.4, 0.01, 0.14, BM(0xf0d890), i * 3, 0.011, 6.5, g);
    box(BW + 6, 0.16, 3.0, TM(0xb8a8a0), 0, 0.08, 11.5, g);
    this.streetProps(g, night);

    // ---------------- opposite fire escape / rooftop where Leo stands (acts 2 & 3)
    if (act > 1) {
      const rm = TM(0x2a2330);
      box(7, 0.07, 0.07, rm, 0, E - 0.45, 7.3, g); box(7, 0.05, 0.05, rm, 0, E - 1.0, 7.3, g);
      for (let x = -3.5; x <= 3.5; x += 0.7) box(0.05, 1.2, 0.05, rm, x, E - 1.05, 7.3, g);
      box(7, 0.08, 2.4, TM(0x3a3340), 0, E - 1.65, 8.5, g);
      if (act === 3) { // rooftop extras: string lights
        for (let i = 0; i < 14; i++) { const x = -3.4 + i * 0.52; mesh(G.sph(0.05, 6, 4), BM([0xffd34d, 0xff4fa3, 0x3fe0ff][i % 3]), x, E - 0.35 + Math.sin(i * 0.9) * 0.05, 7.25, g); }
      }
    }

    // ---------------- distant skyline + clouds
    for (let i = 0; i < 22; i++) {
      const w = rand(4, 9), h = rand(10, 32), x = -70 + i * 6.5 + rand(-2, 2);
      const b = box(w, h, 5, BM(night ? 0x2a1a44 : 0xc07a8a, { fog: true }), x, h / 2, -55 - rand(0, 20), g);
      if (night) for (let k = 0; k < 6; k++) box(0.6, 0.8, 0.1, BM(pick([0xffd890, 0xff9adf, 0x9ae0ff])), x + rand(-w / 2 + 0.5, w / 2 - 0.5), rand(2, h - 1), b.position.z + 2.55, g);
    }
    for (let i = 0; i < 4; i++) {
      const cg = new THREE.Group(); cg.position.set(rand(-40, 40), rand(20, 34), rand(-90, -60)); g.add(cg);
      const cm = BM(night ? 0x5a3a7a : 0xffc6c0, { fog: false });
      for (let k = 0; k < 5; k++) { const s = mesh(G.sph(rand(2, 3.6), 10, 8), cm, k * 2.4 - 5, rand(-0.6, 0.6), 0, cg); s.scale.y = 0.5; }
      this.upd.push((dt) => { cg.position.x += dt * 0.4; if (cg.position.x > 60) cg.position.x = -60; });
    }

    // ---------------- target windows
    wins.forEach((w, i) => this.targetWindow(g, w, night, cfg));
    // ---------------- obstacles
    if (cfg.laundry) this.laundry(g, Object.assign({ collide: true }, cfg.laundry));
    if (cfg.cat) this.addCat(g, this.targets[cfg.cat.win || 0], cfg.cat);
    if (cfg.washer) this.addWasher(g, this.targets[0], cfg.washer);
    if (cfg.fan) this.addFan(g, this.targets[0], cfg.fan);
    this.mergeStatic(g);
    return this;
  },

  // bake all static facade meshes into one mesh per material (keeps draw calls low on phones)
  mergeStatic(g) {
    g.updateMatrixWorld(true);
    const buckets = new Map();
    for (const m of g.children.slice()) {
      if (!m.isMesh || m.isInstancedMesh || m.userData.dyn || m.children.length || Array.isArray(m.material)) continue;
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

  door(g, x) {
    box(1.5, 2.6, 0.12, stoneMat, x, 1.3, 0.04, g);
    box(1.1, 2.2, 0.06, TM(0x5a2a3a), x, 1.15, 0.1, g);
    box(0.5, 0.9, 0.04, BM(NIGHT ? 0xffd890 : 0x3a5a7a), x, 1.6, 0.14, g);
    box(1.8, 0.12, 0.8, stoneMat, x, 0.22, 0.4, g); box(1.8, 0.12, 0.5, stoneMat, x, 0.34, 0.25, g);
    const aw = box(1.9, 0.1, 0.9, TM(0xe0204a), x, 2.75, 0.5, g); aw.rotation.x = 0.35;
    const st = signTexture('SUNSET', null, '#1b0f22', '#ffd34d'); this.disp.push(st);
    const m = new THREE.MeshBasicMaterial({ map: st }); this.disp.push(m);
    mesh(G.plane(1.3, 0.32), m, x, 2.5, 0.96, g);
  },

  decorWindow(g, x, y, w, h, night, seed) {
    const r = (seed * 9301 + 49297) % 233280 / 233280;
    const lit = night ? r < 0.55 : r < 0.12;
    box(w + 0.24, h + 0.24, 0.08, stoneMat, x, y, 0.04, g);
    const glass = lit ? BM(r < 0.3 ? 0xffc870 : 0xff9ad0) : TM(night ? 0x1e2440 : 0x3a5a8a);
    box(w, h, 0.04, glass, x, y, 0.06, g);
    if (!lit) { const sh = box(w * 0.35, h * 0.9, 0.02, BM(0xffffff, { transparent: true, opacity: 0.18 }), x - w * 0.2, y + 0.02, 0.09, g); sh.rotation.z = 0.25; }
    box(0.07, h, 0.06, TM(0xf4ecdc), x, y, 0.09, g); box(w, 0.07, 0.06, TM(0xf4ecdc), x, y + h * 0.1, 0.09, g);
    if (r > 0.5) { box(w * 0.42, h * 0.85, 0.02, BM(lit ? 0xd86a4a : 0x8a3a4a), x - w * 0.27, y + 0.04, 0.085, g); box(w * 0.42, h * 0.85, 0.02, BM(lit ? 0xd86a4a : 0x8a3a4a), x + w * 0.27, y + 0.04, 0.085, g); }
    box(w + 0.5, 0.12, 0.36, stoneMat, x, y - h / 2 - 0.1, 0.16, g);
    box(w + 0.4, 0.22, 0.14, stoneMat, x, y + h / 2 + 0.16, 0.07, g);
    box(0.22, 0.26, 0.16, stoneMat, x, y + h / 2 + 0.2, 0.1, g);
    if (r < 0.35) { // flower pots
      for (let k = -1; k <= 1; k += 2) { mesh(G.cyl(0.14, 0.1, 0.24, 10), TM(0xc4643a), x + k * 0.38, y - h / 2 + 0.08, 0.18, g); mesh(G.sph(0.17, 8, 6), TM(0x4a9a4a), x + k * 0.38, y - h / 2 + 0.28, 0.18, g); mesh(G.sph(0.05, 6, 4), BM(pick([0xff5e7e, 0xffd34d, 0xffffff])), x + k * 0.38 + 0.06, y - h / 2 + 0.38, 0.28, g); }
    } else if (r < 0.6) { // AC unit
      const ac = box(0.75, 0.48, 0.5, TM(0xc8ccd4), x + 0.1, y - h / 2 - 0.42, 0.28, g);
      for (let k = 0; k < 5; k++) box(0.6, 0.025, 0.02, BM(0x6a7080), x + 0.1, y - h / 2 - 0.6 + k * 0.08, 0.54, g);
    }
  },

  fireEscape(g) {
    const m = TM(0x2a2330);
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
    mesh(G.cyl(0.07, 0.1, 4.2, 8), TM(0x2a2a3a), 0, 2.1, 0, lp); box(0.8, 0.06, 0.06, TM(0x2a2a3a), 0.35, 4.15, 0, lp);
    mesh(G.cone(0.22, 0.28, 10, true), TM(0x2a2a3a), 0.7, 4.05, 0, lp);
    mesh(G.sph(0.13, 10, 8), BM(night ? 0xfff0b0 : 0xd8d0c0), 0.7, 3.93, 0, lp);
    if (night) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX_SOFT, color: 0xffd890, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.8, depthWrite: false })); s.scale.set(2.4, 2.4, 1); s.position.set(0.7, 3.9, 0); lp.add(s); this.disp.push(s.material); }
    // fire hydrant
    const hy = new THREE.Group(); hy.position.set(2.5, 0.16, 2.2); g.add(hy);
    const hb = mesh(G.cyl(0.13, 0.15, 0.5, 10), TM(0xe0204a), 0, 0.25, 0, hy); outline(hb, 1.08);
    mesh(G.sph(0.13, 10, 8), TM(0xe0204a), 0, 0.52, 0, hy); mesh(G.cyl(0.05, 0.05, 0.36, 8), TM(0xc01a3a), 0, 0.33, 0, hy).rotation.z = Math.PI / 2;
    // the sawed-off hoop: Mr. Vance's crime scene
    const st = new THREE.Group(); st.position.set(1.3, 0.16, 2.4); g.add(st);
    const pole = mesh(G.cyl(0.09, 0.09, 0.9, 10), TM(0x3a5ad0), 0, 0.45, 0, st); outline(pole, 1.1);
    mesh(G.cyl(0.095, 0.095, 0.04, 10), TM(0xd8d8e0), 0, 0.91, 0, st).rotation.z = 0.2;
    const bb = makeHoop(false, 0.8); bb.position.set(0.9, 0.05, 0.2); bb.rotation.set(-1.25, 0.4, 0.1); st.add(bb);
    const sgnT = signTexture('NO HOOPS', 'BY ORDER OF THE HOA', '#ffffff', '#e0204a'); this.disp.push(sgnT);
    const sgM = new THREE.MeshToonMaterial({ map: sgnT, gradientMap: GRAD }); this.disp.push(sgM);
    const sgp = mesh(G.plane(0.9, 0.24), sgM, 0, 0.65, 0.1, st); sgp.rotation.z = -0.12;
    // trash can & a few kids' chalk marks
    const tc = mesh(G.cyl(0.25, 0.22, 0.7, 12), TM(0x5a7a6a), -1.6, 0.51, 2.3, g); outline(tc, 1.05);
    mesh(G.cyl(0.27, 0.27, 0.06, 12), TM(0x4a6a5a), -1.6, 0.88, 2.3, g);
  },

  // ---------------------------------------------------------------- target windows
  targetWindow(g, w, night, cfg) {
    const x0 = w.x - w.w / 2, x1 = w.x + w.w / 2, y0 = w.y - w.h / 2, y1 = w.y + w.h / 2;
    const gold = !!w.golden;
    const trim = gold ? BM(0xffc400) : TM(0xf4ecdc);
    // reveal (jambs) so the opening has depth
    const jm = TM(0xe8dcc8);
    box(0.12, w.h + 0.24, 0.42, jm, x0 - 0.06, w.y, -0.2, g); box(0.12, w.h + 0.24, 0.42, jm, x1 + 0.06, w.y, -0.2, g);
    box(w.w + 0.24, 0.12, 0.42, jm, w.x, y1 + 0.06, -0.2, g); box(w.w + 0.24, 0.12, 0.42, jm, w.x, y0 - 0.06, -0.2, g);
    // trim, sill, lintel
    box(w.w + 0.3, 0.12, 0.1, trim, w.x, y1 + 0.06, 0.05, g); box(0.12, w.h, 0.1, trim, x0 - 0.06, w.y, 0.05, g); box(0.12, w.h, 0.1, trim, x1 + 0.06, w.y, 0.05, g);
    const sill = box(w.w + 0.5, 0.14, 0.42, gold ? trim : stoneMat, w.x, y0 - 0.07, 0.17, g);
    box(w.w + 0.44, 0.24, 0.16, gold ? trim : stoneMat, w.x, y1 + 0.24, 0.08, g);
    box(0.26, 0.3, 0.2, gold ? BM(0xff8a1f) : stoneMat, w.x, y1 + 0.28, 0.12, g);
    // raised sash (the window is open from below)
    box(w.w, 0.08, 0.08, trim, w.x, y1 - 0.04, -0.3, g);
    // interior room
    const room = makeRoom(w, g, this.disp, night);
    // curtains
    const curtains = [];
    const ccol = gold ? 0xffd34d : pick([0xe0204a, 0x3fae9a, 0xffb02e, 0x7a4dff, 0xff6a9a]);
    const cmat = TM(ccol, { side: THREE.DoubleSide });
    box(w.w + 0.2, 0.04, 0.04, TM(0x5a3a2a), w.x, y1 - 0.12, -0.42, g);
    [-1, 1].forEach(sd => {
      const cw = w.w * 0.3, ch = w.h * 0.92;
      const geo = new THREE.PlaneGeometry(cw, ch, 5, 8); this.disp.push(geo);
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
        const pt = mesh(G.cyl(0.2, 0.14, 0.34, 12), TM(0xc4643a), 0, 0.17, 0, pg); outline(pt, 1.06);
        mesh(G.cyl(0.215, 0.2, 0.07, 12), TM(0xd8784a), 0, 0.33, 0, pg);
        const bush = mesh(G.sph(0.21, 10, 8), TM(0x3f9a4a), 0, 0.5, 0, pg); bush.scale.y = 0.85;
        for (let k = 0; k < 5; k++) mesh(G.sph(0.05, 6, 4), BM(pick([0xff4a6a, 0xffd34d, 0xffffff, 0xff8ad0])), rand(-0.15, 0.15), 0.55 + rand(0, 0.15), rand(0.05, 0.18), pg);
        const col = { kind: 'pot', min: V3(px - 0.22, y0, 0.0), max: V3(px + 0.22, y0 + 0.66, 0.42), e: 0, pass: true, mesh: pg, alive: true };
        this.colliders.push(col); this.pots.push(col);
      });
    }
    // shutters
    if (cfg.shutters && (cfg.shutters.win == null || cfg.shutters.win === this.targets.length)) this.addShutters(g, T, cfg.shutters);
    // boss: glass transom above the window
    if (T.boss) {
      const tg = new THREE.Group(); g.add(tg);
      box(w.w + 0.3, 0.6, 0.06, TM(0xf4ecdc), w.x, y1 + 0.75, 0.04, tg);
      const gm = BM(0x9ae0ff, { transparent: true, opacity: 0.6 });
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
      box(0.05, 0.12, 0.08, TM(0x2a2a2a), -sd * 0.03, T.h * 0.3, 0, pv); box(0.05, 0.12, 0.08, TM(0x2a2a2a), -sd * 0.03, -T.h * 0.3, 0, pv);
      return pv;
    };
    const L = mk(-1), R = mk(1);
    const S = { period: o.period || 2.5, cmax: o.max || 0.75, phase: 0, c: 0, last: 0, speedUp: 1 };
    T.shutter = S;
    this.upd.push((dt, t) => {
      S.phase = (S.phase + dt * S.speedUp / S.period) % 1;
      const ph = S.phase;
      let c;
      if (ph < 0.3) c = 0; else if (ph < 0.45) c = smooth((ph - 0.3) / 0.15); else if (ph < 0.8) c = 1; else if (ph < 0.95) c = 1 - smooth((ph - 0.8) / 0.15); else c = 0;
      const stage = ph < 0.3 ? 0 : ph < 0.45 ? 1 : ph < 0.8 ? 2 : 3;
      if (stage !== S.last) { if (stage === 1 || stage === 3) { if (o.steel) Sfx.zap(); else Sfx.creak(); } if (stage === 2) Sfx.wood(); S.last = stage; }
      S.c = c * S.cmax;
      const phi = (1 - S.c) * 2.85;
      L.rotation.y = -phi; R.rotation.y = phi;
      const b = (T.w / 2) * Math.max(0, Math.cos(phi));
      T.blockL = b; T.blockR = b;
    });
  },

  laundry(g, o) {
    const x0 = o.x0 == null ? -3.2 : o.x0, x1 = o.x1 == null ? 3.2 : o.x1, y = o.y, z = o.z;
    const line = mesh(G.cyl(0.012, 0.012, x1 - x0, 4), BM(0xf4ecdc), (x0 + x1) / 2, y, z, g); line.rotation.z = Math.PI / 2;
    box(0.1, 0.1, z + 0.1, TM(0x3a2a2a), x0, y, z / 2, g); box(0.1, 0.1, z + 0.1, TM(0x3a2a2a), x1, y, z / 2, g);
    const colors = [0xff5e7e, 0x3fc4ff, 0xffd34d, 0x6fe04a, 0xffffff, 0xb08aff, 0xff8a1f];
    const items = [];
    const n = o.n || 6; const span = x1 - x0;
    for (let i = 0; i < n; i++) {
      const px = x0 + span * (i + 0.5) / n + rand(-0.1, 0.1);
      const pv = new THREE.Group(); pv.position.set(px, y, z); g.add(pv);
      const type = i % 3;
      const col = pick(colors);
      let hw, hh;
      if (type === 0) { hw = 0.6; hh = 0.66; const b = box(0.46, 0.62, 0.03, TM(col, { side: THREE.DoubleSide }), 0, -0.33, 0, pv); box(0.62, 0.17, 0.03, TM(col), 0, -0.1, 0, pv); box(0.16, 0.06, 0.035, BM(0xffffff), 0, -0.05, 0.01, pv); }
      else if (type === 1) { hw = 0.44; hh = 0.78; box(0.2, 0.76, 0.03, TM(0x3a5ad0), -0.11, -0.39, 0, pv); box(0.2, 0.76, 0.03, TM(0x3a5ad0), 0.11, -0.39, 0, pv); box(0.44, 0.12, 0.035, TM(0x2a4ab0), 0, -0.05, 0, pv); }
      else { hw = 0.32; hh = 0.4; box(0.12, 0.36, 0.03, TM(col), -0.08, -0.18, 0, pv); box(0.12, 0.36, 0.03, TM(pick(colors)), 0.1, -0.2, 0, pv); }
      box(0.04, 0.06, 0.05, TM(0xc8a070), -hw * 0.35, 0, 0.02, pv); box(0.04, 0.06, 0.05, TM(0xc8a070), hw * 0.35, 0, 0.02, pv);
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
    const m = TM(0x8a93a3), y = TM(0xffd34d);
    box(2.3, 0.08, 0.6, m, 0, 0, 0, P);
    const plateT = signTexture('SQUEAKY CLEAN CO.', 'HOA APPROVED', '#ffd34d', '#1b0f22'); this.disp.push(plateT);
    const pm = new THREE.MeshToonMaterial({ map: plateT, gradientMap: GRAD }); this.disp.push(pm);
    mesh(G.box(2.3, 0.42, 0.04), pm, 0, 0.25, 0.3, P);
    box(2.3, 0.05, 0.05, y, 0, 0.95, 0.3, P);
    [-1.12, 0, 1.12].forEach(x => box(0.05, 0.95, 0.05, y, x, 0.48, 0.3, P));
    [-1.0, 1.0].forEach(x => box(0.025, 16, 0.025, BM(0x2a2a2a), x, 8, 0, P));
    const W = makePerson({ hat: 'cap', color: 0x3a3a5a }); W.g.position.set(0.3, 0.04, 0); W.base = 0.04; P.add(W.g);
    const pole = box(0.04, 1.4, 0.04, BM(0xd0d0d0), 0.55, 1.2, 0.05, W.g); pole.rotation.z = -0.5;
    mesh(G.cyl(0.13, 0.11, 0.22, 10), TM(0x3fc4ff), -0.6, 0.15, 0, P);
    // the washer's personal outline makes him readable from the street
    W.g.children.forEach(c => { if (c.isMesh) c.material = TM(0x3a3a5a); });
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
    const rm = TM(0x2a2330);
    box(1.5, 0.05, 0.05, rm, bx, by + 0.85, 1.28, g); for (let x = -0.7; x <= 0.7; x += 0.35) box(0.04, 0.85, 0.04, rm, bx + x, by + 0.45, 1.28, g);
    const F = new THREE.Group(); F.position.set(bx - 0.1, by + 0.07, 0.65); g.add(F);
    mesh(G.cyl(0.3, 0.35, 0.08, 14), TM(0x3a3a4a), 0, 0.04, 0, F); mesh(G.cyl(0.05, 0.05, 0.9, 8), TM(0x8a93a3), 0, 0.5, 0, F);
    const head = new THREE.Group(); head.position.y = 1.0; F.add(head);
    const tilt = new THREE.Group(); tilt.rotation.x = -0.75; head.add(tilt);
    mesh(G.cyl(0.14, 0.16, 0.3, 12), TM(0x3fc4ff), 0, 0, -0.18, tilt).rotation.x = Math.PI / 2;
    const cage = mesh(G.tor(0.5, 0.03, 6, 26), TM(0xd0d8e0), 0, 0, 0.05, tilt); const cage2 = mesh(G.tor(0.5, 0.03, 6, 26), TM(0xd0d8e0), 0, 0, 0.2, tilt);
    for (let i = 0; i < 8; i++) box(0.02, 1.0, 0.02, TM(0xd0d8e0), 0, 0, 0.2, tilt).rotation.z = i * Math.PI / 8;
    const blades = new THREE.Group(); blades.position.z = 0.12; tilt.add(blades);
    for (let i = 0; i < 3; i++) { const b = box(0.2, 0.42, 0.02, TM(0x3fc4ff), 0, 0.24, 0, new THREE.Group()); const holder = b.parent; holder.rotation.z = i * TAU / 3; blades.add(holder); b.rotation.y = 0.4; }
    const vs = signTexture('PROPERTY OF', 'A. VANCE · DO NOT TOUCH', '#e0204a', '#ffffff'); this.disp.push(vs);
    const vm = new THREE.MeshToonMaterial({ map: vs, gradientMap: GRAD }); this.disp.push(vm);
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
    this.targets.forEach(T => {
      T.room.update(dt, t);
      T.curtains.forEach(c => {
        const pos = c.geo.attributes.position, b = c.base;
        for (let i = 0; i < pos.count; i++) {
          const bx = b[i * 3], by = b[i * 3 + 1];
          const s = clamp((c.ch / 2 - by) / c.ch, 0, 1);
          const flutter = Math.sin(t * (2.4 + Math.abs(wnd) * 1.4) + bx * 7 + by * 3 + c.ph);
          pos.array[i * 3] = bx + wnd * 0.09 * s * s + flutter * 0.015 * s * (0.5 + Math.abs(wnd));
          pos.array[i * 3 + 2] = s * s * (0.05 + Math.abs(wnd) * 0.11) * (1 + 0.5 * flutter) + Math.sin(bx * 20 + c.sd) * 0.02;
        }
        pos.needsUpdate = true;
        c.geo.computeVertexNormals();
      });
    });
    this.upd.forEach(f => f(dt, t));
  }
};

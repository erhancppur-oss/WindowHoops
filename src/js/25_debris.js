// =====================================================================
//  Rigid debris (pottery and glass shards, brick chips) and wall scuffs
// =====================================================================
const Debris = {
  p: [], MAX: 64, geos: null,
  init() {
    const pts = [[0.13, 0], [0.145, 0.06], [0.185, 0.28], [0.21, 0.29], [0.215, 0.36]].map(q => new THREE.Vector2(q[0], q[1] - 0.18));
    const pot = [];
    // slice the pot wall into curved shards, centred on their own middle
    for (const [a, b] of [[0, 2], [1, 3], [2, 4]]) for (let i = 0; i < 4; i++) { const g = new THREE.LatheGeometry(pts.slice(a, b + 1), 4, i * 1.57, 0.7 + (i % 3) * 0.35); g.computeBoundingBox(); const c = V3(); g.boundingBox.getCenter(c); g.translate(-c.x, -c.y, -c.z); g.userData = { c }; pot.push(g); }
    const glass = []; for (let i = 0; i < 6; i++) { const s = new THREE.Shape(), n = 3 + (i % 3); for (let k = 0; k < n; k++) { const a = k / n * TAU + rand(-.4, .4), r = rand(0.04, 0.12); s[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } glass.push(new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false })); }
    const chip = [0, 1, 2].map(i => { const g = new THREE.IcosahedronGeometry(0.022 + i * 0.008, 0), q = g.attributes.position; for (let k = 0; k < q.count; k++) q.setXYZ(k, q.getX(k) * (0.7 + (i * .3)), q.getY(k) * 0.6, q.getZ(k)); return g; });
    this.geos = { pot, glass, chip };
    this.mats = { pot: std({ color: 0xa85a38, roughness: 0.85, side: THREE.DoubleSide }), soil: std({ color: 0x2c1d14, roughness: 1 }), glass: std({ color: 0xc8e4ec, roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.55, side: THREE.DoubleSide }), brick: std({ color: 0x8a4a38, roughness: 0.95 }) };
    // scuff left on the wall by the ball
    const [c, x] = cvs(128, 128), im = x.createImageData(128, 128), n = noiseMap(256, 16, 4, 41);
    for (let i = 0; i < 16384; i++) { const X = (i & 127) / 63.5 - 1, Y = (i >> 7) / 63.5 - 1, r = Math.hypot(X, Y), v = n[(i >> 7) * 256 + (i & 127)]; im.data[i * 4] = 226; im.data[i * 4 + 1] = 200; im.data[i * 4 + 2] = 178; im.data[i * 4 + 3] = 255 * clamp(Math.exp(-Math.pow((r - 0.5) * 3.2, 2)) * (v - 0.25) * 1.5, 0, 0.75); }
    x.putImageData(im, 0, 0); const t = ctex(c);
    this.scuffs = [0, 1, 2, 3].map(() => { const m = mesh(G.plane(0.34, 0.34), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 0, 0, 0.012, scene); m.visible = false; return m; });
    this.sc = 0;
  },
  add(geo, mat, x, y, z, vx, vy, vz, life = 3) {
    let d = this.p.find(q => q.life <= 0);
    if (!d) { if (this.p.length >= this.MAX) d = this.p.reduce((a, b) => a.life < b.life ? a : b); else { d = { m: new THREE.Mesh(geo, mat), v: V3(), w: V3(), life: 0 }; scene.add(d.m); this.p.push(d); } }
    d.m.geometry = geo; d.m.material = mat; d.m.castShadow = !mat.transparent; d.m.receiveShadow = true; d.m.visible = true; d.m.scale.setScalar(1);
    d.m.position.set(x, y, z); d.m.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6)); d.v.set(vx, vy, vz); d.w.set(rand(-9, 9), rand(-9, 9), rand(-9, 9)); d.life = life; d.hits = 0;
    return d;
  },
  pot(x, y, z, vz) {
    for (const g of this.geos.pot) { const c = g.userData.c, d = this.add(g, this.mats.pot, x + c.x, y + 0.18 + c.y, z + c.z, c.x * 9 + rand(-.7, .7), rand(0.4, 2.6), c.z * 8 + vz * 0.16 + rand(-.5, .9)); d.m.rotation.set(0, 0, 0); }
    for (let i = 0; i < 9; i++) this.add(this.geos.chip[i % 3], this.mats.soil, x + rand(-.1, .1), y + 0.25, z + rand(-.1, .1), rand(-1.3, 1.3), rand(0.5, 2.4), rand(-.5, 1.6));
  },
  glass(x, y, z, n, w) { for (let i = 0; i < n; i++) this.add(this.geos.glass[i % 6], this.mats.glass, x + rand(-w, w), y + rand(-.2, .2), z, rand(-2, 2), rand(0, 3), rand(0.8, 5), 3.5); },
  chips(x, y, n) { for (let i = 0; i < n; i++) this.add(this.geos.chip[i % 3], this.mats.brick, x + rand(-.08, .08), y + rand(-.08, .08), 0.05, rand(-1.2, 1.2), rand(-.2, 1.6), rand(0.5, 1.9), 1.8).m.scale.setScalar(rand(0.4, 0.9)); },
  scuff(x, y) { const m = this.scuffs[this.sc++ % 4]; m.position.set(x, y, 0.012); m.rotation.z = rand(0, 6); m.material.opacity = 0.9; m.visible = true; },
  update(dt) {
    for (const d of this.p) {
      if (d.life <= 0) continue;
      d.life -= dt; if (d.life <= 0) { d.m.visible = false; continue; }
      d.v.y -= 9.8 * dt; const q = d.m.position; q.addScaledVector(d.v, dt);
      d.m.rotation.x += d.w.x * dt; d.m.rotation.y += d.w.y * dt; d.m.rotation.z += d.w.z * dt;
      if (q.z < 0.06 && q.z > -0.05) { q.z = 0.06; d.v.z = Math.abs(d.v.z) * 0.4; }
      const fl = q.z < 3 && q.z > 0 ? 0.18 : 0.02;
      if (q.y < fl) { q.y = fl; if (d.hits++ < 2 && d.v.y < -2) Sfx.tick(d.m.material === this.mats.glass ? 1 : 0, Math.min(1, -d.v.y / 9)); d.v.y *= -0.28; d.v.x *= 0.55; d.v.z *= 0.55; d.w.multiplyScalar(0.4); if (Math.abs(d.v.y) < 0.4) { d.v.set(0, 0, 0); d.w.set(0, 0, 0); } }
      if (d.life < 0.4) d.m.scale.setScalar(Math.max(0.01, d.life / 0.4));
    }
    for (const m of this.scuffs) if (m.visible) { m.material.opacity -= dt * 0.12; if (m.material.opacity <= 0) m.visible = false; }
  },
  clear() { this.p.forEach(d => { d.life = 0; d.m.visible = false; }); this.scuffs.forEach(m => m.visible = false); }
};

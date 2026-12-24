// =====================================================================
//  Props: people, Barnaby the cat, hoops, room interiors with reactions
// =====================================================================
const FABS = { 0x5a2a4a: 0x6d7f86, 0x4a2040: 0x5f7078, 0x5a2a3a: 0x7c4a3c, 0x6a2a3a: 0x6b3a2e, 0x4a2a5a: 0x8a8478 };
// furniture: upholstery, wood by default, dark metal when no colour is given
function silMat(c) {
  if (c == null) return MT(0x3a3634, 0.45, 0.8);
  if (FABS[c]) return fabricMat(FABS[c]);
  const h = {}; new THREE.Color(c).getHSL(h);
  return woodMat(new THREE.Color().setHSL(0.072, 0.46, clamp(h.l * 1.7, 0.16, 0.5)).getHex());
}

// ---------------------------------------------------------------- tenants
const SKIN = [0xe6b48f, 0xc98d66, 0x8d5a3c, 0xf0c6a4, 0x6e4630], HAIR = [0x2a1c14, 0x4a2f1c, 0x7a5230, 0x1a1616, 0x8c8580];
const SHIRT = [0x5a7a96, 0x9a4a3c, 0x6a8060, 0xb89a5c, 0x7a5a7c, 0xd8d0c0], PANTS = [0x2c3444, 0x4a4238, 0x38383c];
function makePerson(o = {}) {
  const g = new THREE.Group(), s = o.scale || 1, vance = o.hat === 'vance', chef = o.hat === 'chef';
  const skin = std({ color: pick(SKIN), roughness: 0.58 }), hair = std({ color: vance ? 0xd2d0cc : pick(HAIR), roughness: 0.9 });
  const shirt = fabricMat(vance ? 0x2e3038 : chef ? 0xece8e0 : o.hat === 'night' ? 0x8aa0c0 : o.color || pick(SHIRT)), pants = fabricMat(vance ? 0x2a2c34 : pick(PANTS)), shoe = TM(0x2a211c, { roughness: 0.4 });
  const body = mesh(G.lathe('torso', [[0.0, 0.5], [0.13, 0.52], [0.145, 0.62], [0.135, 0.75], [0.165, 0.92], [0.165, 1.02], [0.1, 1.085], [0.05, 1.1], [0.0, 1.1]], 18), shirt, 0, 0, 0, g); body.scale.z = 0.72;
  mesh(G.cyl(0.047, 0.055, 0.12, 12), skin, 0, 1.12, 0, g);
  const head = new THREE.Group(); head.position.set(0, 1.27, 0.01); g.add(head);
  mesh(G.lathe('skull', [[0.0, -0.145], [0.05, -0.14], [0.082, -0.095], [0.1, -0.02], [0.107, 0.05], [0.088, 0.115], [0.04, 0.143], [0.0, 0.145]], 20), skin, 0, 0, 0, head);
  mesh(G.sph(0.02, 8, 6), skin, 0, -0.022, 0.104, head).scale.set(0.8, 1.3, 1.1);
  [-1, 1].forEach(d => {
    mesh(G.sph(0.022, 8, 6), skin, d * 0.106, -0.01, 0, head).scale.set(0.5, 1.2, 0.8);
    mesh(G.sph(0.0165, 10, 8), TM(0xf4f0ea, { roughness: 0.25 }), d * 0.038, 0.018, 0.09, head); mesh(G.sph(0.0095, 8, 6), TM(0x2a1a12, { roughness: 0.15 }), d * 0.038, 0.018, 0.102, head);
    const br = box(0.04, 0.009, 0.012, hair, d * 0.038, 0.052, 0.099, head); br.rotation.z = -d * (vance ? -0.35 : 0.08);
  });
  const lip = box(0.045, 0.009, 0.01, TM(0x9a5044), 0, -0.074, 0.088, head); lip.scale.y = 1.1;
  if (vance) [-1, 1].forEach(d => mesh(G.sph(0.045, 10, 8), hair, d * 0.092, 0.0, -0.03, head).scale.set(0.6, 1.1, 1.2));
  else { const hr = mesh(new THREE.SphereGeometry(0.116, 18, 12, 0, TAU, 0, Math.PI * 0.52), hair, 0, 0.032, -0.014, head); hr.scale.set(1.03, 1.2, 1.08); hr.rotation.x = -0.32; }
  const limb = (x, y, up, lo, r0, r1, m, endM, foot) => {
    const L = new THREE.Group(); L.position.set(x, y, 0); g.add(L);
    mesh(G.cyl(r0, r0 * 0.86, up, 10), m, 0, -up / 2, 0, L); mesh(G.sph(r0, 10, 8), m, 0, 0, 0, L); mesh(G.sph(r0 * 0.88, 10, 8), m, 0, -up, 0, L);
    const f = new THREE.Group(); f.position.y = -up; L.add(f); mesh(G.cyl(r0 * 0.84, r1, lo, 10), foot || vance || chef ? m : skin, 0, -lo / 2, 0, f);
    if (foot) { const b = mesh(G.sph(0.055, 10, 8), endM, 0, -lo - 0.01, 0.035, f); b.scale.set(0.8, 0.6, 1.5); } else { mesh(G.sph(r1 * 1.18, 10, 8), endM, 0, -lo - 0.025, 0, f).scale.set(0.8, 1.35, 0.7); f.rotation.x = -0.35; }
    return L;
  };
  const armL = limb(-0.185, 1.005, 0.23, 0.22, 0.047, 0.032, shirt, skin), armR = limb(0.185, 1.005, 0.23, 0.22, 0.047, 0.032, shirt, skin);
  limb(-0.075, 0.54, 0.24, 0.23, 0.072, 0.045, pants, shoe, true); limb(0.075, 0.54, 0.24, 0.23, 0.072, 0.045, pants, shoe, true);
  if (chef) { mesh(G.cyl(0.108, 0.1, 0.12, 16), TM(0xf2eee6), 0, 0.14, 0, head); const t = mesh(G.sph(0.135, 14, 10), TM(0xf2eee6), 0, 0.22, 0, head); t.scale.y = 0.6; box(0.2, 0.36, 0.01, TM(0xdcd6ca), 0, 0.78, 0.118, g); }
  if (o.hat === 'night') { const c = mesh(G.cone(0.11, 0.28, 14), fabricMat(0x8aa0c0), 0.04, 0.2, 0, head); c.rotation.z = -0.5; mesh(G.sph(0.03, 10, 8), TM(0xf0ece4), 0.13, 0.31, 0, head); }
  if (o.hat === 'bun') mesh(G.sph(0.055, 12, 10), hair, 0, 0.15, -0.05, head);
  if (o.hat === 'cap') { const c = mesh(new THREE.SphereGeometry(0.12, 18, 10, 0, TAU, 0, Math.PI / 2), fabricMat(0x2f4a7c), 0, 0.045, 0, head); c.scale.y = 0.85; const v = mesh(G.cyl(0.085, 0.085, 0.012, 16), fabricMat(0x2f4a7c), 0, 0.05, 0.1, head); v.scale.z = 0.9; }
  if (vance) { // round steel glasses and a silk bow tie
    [-1, 1].forEach(d => mesh(G.tor(0.026, 0.004, 6, 18), MT(0xd8b860, 0.2, 1), d * 0.038, 0.016, 0.112, head)); box(0.024, 0.005, 0.005, MT(0xd8b860, 0.2, 1), 0, 0.02, 0.114, head);
    [-1, 1].forEach(d => { const w = mesh(G.cone(0.03, 0.055, 4), TM(0xa01a2c, { roughness: 0.35 }), d * 0.03, 1.075, 0.088, g); w.rotation.z = d * Math.PI / 2; });
    box(0.075, 0.2, 0.01, TM(0xeeeae2), 0, 0.98, 0.112, g);
  }
  g.scale.setScalar(s);
  const P = { g, head, armL, armR, body, jump: 0, base: 0, wave: 0, shake: 0 };
  P.react = (big) => { P.jump = big ? 1.4 : 1; };
  P.update = (dt, t) => {
    if (P.jump > 0) {
      P.jump = Math.max(0, P.jump - dt * 1.1);
      const k = 1 - (P.jump % 1);
      g.position.y = P.base + Math.abs(Math.sin(k * Math.PI * 2)) * 0.35 * s;
      armL.rotation.z = -2.6 + Math.sin(t * 30) * 0.3; armR.rotation.z = 2.6 - Math.sin(t * 30) * 0.3;
      head.rotation.z = Math.sin(t * 25) * 0.25;
      if (P.jump === 0) { g.position.y = P.base; armL.rotation.z = armR.rotation.z = 0; head.rotation.z = 0; }
    } else {
      body.scale.y = 1 + Math.sin(t * 2 + P.base) * 0.012;
      if (P.wave > 0) { P.wave -= dt; armR.rotation.z = 2.4 + Math.sin(t * 14) * 0.4; if (P.wave <= 0) armR.rotation.z = 0; }
    }
  };
  return P;
}

// ginger tabby coat
function furTextures() {
  const S = 256, [c, x] = cvs(S, S), [hc, hx] = cvs(S, S); x.fillStyle = '#c9803c'; x.fillRect(0, 0, S, S); hx.fillStyle = '#777'; hx.fillRect(0, 0, S, S);
  x.lineCap = 'round'; for (let i = 0; i < 9; i++) { const X = i * S / 9 + 8; x.strokeStyle = 'rgba(122,62,22,.75)'; x.lineWidth = 9; x.beginPath(); x.moveTo(X, S * .05); x.bezierCurveTo(X + 14, S * .25, X - 12, S * .42, X + 4, S * .62); x.stroke(); }
  for (let i = 0; i < 5200; i++) { const X = Math.random() * S, Y = Math.random() * S, a = 1.2 + Math.random() * .7, L = 5 + Math.random() * 7, v = Math.random(); x.lineWidth = 1; x.strokeStyle = v < .4 ? 'rgba(90,44,14,.3)' : v < .75 ? 'rgba(255,206,140,.32)' : 'rgba(220,140,66,.4)'; hx.strokeStyle = v < .5 ? '#333' : '#ddd'; [x, hx].forEach(q => { q.beginPath(); q.moveTo(X, Y); q.lineTo(X + Math.cos(a) * L, Y + Math.sin(a) * L); q.stroke(); }); }
  return { map: ctex(c), normal: normalTex(hc, 1.4) };
}

// ---------------------------------------------------------------- Barnaby the alley cat
function makeCat() {
  const g = new THREE.Group();
  const inner = new THREE.Group(); g.add(inner);
  if (!TEX.fur) TEX.fur = furTextures();
  const F = (color, map) => { const m = std({ color, map: map ? TEX.fur.map : null, normalMap: TEX.fur.normal, roughness: 0.95 }); m.normalScale.set(0.7, 0.7); return m; };
  const fur = F(0xffffff, true), dark = F(0x8a4c22), white = F(0xf2e8da), pink = std({ color: 0xc98a86, roughness: 0.5 }), black = std({ color: 0x0c0a08, roughness: 0.12 }), iris = std({ color: 0x9aa83a, roughness: 0.1 });
  const body = mesh(G.sph(0.2, 16, 12), fur, 0, 0.21, 0, inner); body.scale.set(1.5, 1.05, 1.1);
  const belly = mesh(G.sph(0.15, 12, 10), white, 0.04, 0.16, 0.1, inner); belly.scale.set(1.4, 0.9, 0.8);
  mesh(G.sph(0.13, 14, 10), fur, 0.16, 0.24, 0.02, inner);
  const head = new THREE.Group(); head.position.set(0.27, 0.38, 0.03); inner.add(head);
  const hd = mesh(G.sph(0.155, 16, 12), fur, 0, 0, 0, head); hd.scale.set(1.08, 0.95, 1);
  [-1, 1].forEach(sd => {
    const e = mesh(G.cone(0.06, 0.12, 8), fur, sd * 0.085, 0.14, 0, head); e.rotation.z = -sd * 0.35;
    mesh(G.cone(0.035, 0.07, 8), pink, sd * 0.085, 0.135, 0.015, head).rotation.z = -sd * 0.35;
    mesh(G.sph(0.034, 12, 10), iris, sd * 0.058, 0.025, 0.122, head);
    const pu = mesh(G.sph(0.02, 8, 6), black, sd * 0.06, 0.025, 0.146, head); pu.scale.set(0.42, 1.25, 0.6);
    for (let k = -1; k <= 1; k += 2) { const w = box(0.15, 0.003, 0.003, TM(0xf4f0ea), sd * 0.12, -0.03 + k * 0.012, 0.13, head); w.rotation.z = sd * k * 0.12; }
  });
  mesh(G.sph(0.025, 8, 6), pink, 0, -0.025, 0.155, head);
  mesh(G.sph(0.06, 10, 8), white, 0, -0.06, 0.11, head).scale.set(1.3, 0.7, 0.8);
  const brows = box(0.16, 0.02, 0.01, black, 0, 0.075, 0.15, head); brows.visible = false;
  const collar = mesh(G.tor(0.11, 0.022, 6, 16), TM(0xa82a34), 0.21, 0.29, 0.03, inner); collar.rotation.y = Math.PI / 2; collar.rotation.x = 0.4;
  mesh(G.sph(0.03, 8, 6), MT(0xe0b040, 0.25, 1), 0.27, 0.22, 0.12, inner);
  const legs = [];
  [[0.17, 0.1], [0.17, -0.1], [-0.17, 0.1], [-0.17, -0.1]].forEach(([x, z]) => {
    const L = new THREE.Group(); L.position.set(x, 0.13, z); inner.add(L);
    const m = mesh(G.cyl(0.05, 0.055, 0.15, 8), fur, 0, -0.06, 0, L); mesh(G.sph(0.055, 8, 6), white, 0, -0.13, 0.01, L);
    legs.push(L);
  });
  const tail = new THREE.Group(); tail.position.set(-0.28, 0.28, 0); inner.add(tail);
  let parent = tail; const tsegs = [];
  for (let i = 0; i < 5; i++) { const s = new THREE.Group(); s.position.y = i ? 0.085 : 0; parent.add(s); mesh(G.cyl(0.032, 0.036, 0.1, 10), i % 2 ? dark : fur, 0, 0.045, 0, s); mesh(G.sph(0.034, 10, 8), i % 2 ? dark : fur, 0, 0.09, 0, s); s.rotation.z = 0.25; tsegs.push(s); parent = s; }
  g.scale.setScalar(1.25);
  const C = { g, inner, head, legs, tsegs, brows, x: 0, dir: 1, speed: 0.55, pause: 0, swat: 0, puff: 0, minX: -0.5, maxX: 0.5 };
  C.update = (dt, t) => {
    if (C.swat > 0) {
      C.swat -= dt;
      legs[0].rotation.z = 2.2 * Math.sin(Math.min(1, (0.6 - C.swat) / 0.15) * Math.PI / 2);
      inner.scale.setScalar(1 + 0.18 * Math.max(0, C.swat / 0.6));
      tsegs.forEach(s => s.rotation.z = 0.05);
      brows.visible = true;
      if (C.swat <= 0) { legs[0].rotation.z = 0; inner.scale.setScalar(1); brows.visible = false; C.pause = 0.4; }
      return;
    }
    if (C.pause > 0) { C.pause -= dt; head.rotation.y = Math.sin(t * 2) * 0.3; tsegs.forEach((s, i) => s.rotation.z = 0.25 + Math.sin(t * 3 + i) * 0.15); return; }
    C.x += C.dir * C.speed * dt;
    if (C.x > C.maxX) { C.x = C.maxX; C.dir = -1; C.pause = rand(0.3, 0.9); }
    if (C.x < C.minX) { C.x = C.minX; C.dir = 1; C.pause = rand(0.3, 0.9); }
    g.scale.x = 1.25 * C.dir;
    const w = t * C.speed * 16;
    legs.forEach((L, i) => L.rotation.z = Math.sin(w + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.45);
    inner.position.y = Math.abs(Math.sin(w)) * 0.025;
    head.rotation.y = 0;
    tsegs.forEach((s, i) => s.rotation.z = 0.2 + Math.sin(t * 4 - i * 0.6) * 0.18);
  };
  return C;
}

// ---------------------------------------------------------------- hoop (used for the stolen golden hoops & finale)
function makeHoop(gold, scale = 1) {
  const g = new THREE.Group(), gm = MT(0xffb52a, 0.22, 1);
  const board = gold ? gm : std({ color: 0xf2f2f0, roughness: 0.25 }), line = gold ? MT(0x9a5c08, 0.35, 1) : TM(0xc22a30);
  box(1.1, 0.75, 0.05, board, 0, 0.45, 0, g);
  [[0, 0.8, 1.06, 0.03], [0, 0.1, 1.06, 0.03], [-0.52, 0.45, 0.03, 0.72], [0.52, 0.45, 0.03, 0.72], [0, 0.53, 0.46, 0.03], [0, 0.2, 0.46, 0.03], [-0.215, 0.365, 0.03, 0.33], [0.215, 0.365, 0.03, 0.33]].forEach(q => box(q[2], q[3], 0.056, line, q[0], q[1], 0.002, g));
  box(0.16, 0.1, 0.08, gold ? gm : MT(0xc8501e, 0.4, 0.5), 0, 0.15, 0.05, g);
  const rim = mesh(G.tor(0.23, 0.014, 10, 32), gold ? gm : MT(0xd8541c, 0.38, 0.5), 0, 0.15, 0.27, g); rim.rotation.x = Math.PI / 2;
  // woven net: two sets of crossing cords
  const netM = TM(gold ? 0xf0d890 : 0xf0ece4);
  for (let i = 0; i < 12; i++) for (const d of [-1, 1]) for (let r = 0; r < 3; r++) {
    const a0 = (i + r * d * 0.5) / 12 * TAU, a1 = (i + (r + 1) * d * 0.5) / 12 * TAU, r0 = 0.225 - r * 0.03, r1 = 0.225 - (r + 1) * 0.03, y0 = 0.14 - r * 0.11, y1 = y0 - 0.11;
    const A = V3(Math.cos(a0) * r0, y0, 0.27 + Math.sin(a0) * r0), B = V3(Math.cos(a1) * r1, y1, 0.27 + Math.sin(a1) * r1), n = mesh(G.cyl(0.004, 0.004, 0.13, 4), netM, 0, 0, 0, g);
    n.position.copy(A).add(B).multiplyScalar(0.5); n.quaternion.setFromUnitVectors(V3(0, 1, 0), B.sub(A).normalize());
  }
  mergeInto(g);
  g.scale.setScalar(scale);
  return g;
}
// bake a group's plain meshes into one mesh per material
function mergeInto(g) { World.mergeStatic(g, true); }

// ---------------------------------------------------------------- shared animated textures
function tvTexture() {
  const [c, x] = cvs(64, 40);
  const t = ctex(c); t.magFilter = THREE.NearestFilter;
  const T = { tex: t, c, x, mode: 0, k: 0 };
  T.draw = (time) => {
    if (T.mode === 0) {
      const g = x.createLinearGradient(0, 0, 0, 40); g.addColorStop(0, '#6ad0ff'); g.addColorStop(1, '#2a5ad0'); x.fillStyle = g; x.fillRect(0, 0, 64, 40);
      x.fillStyle = '#ffd34d'; x.beginPath(); x.arc(20 + Math.sin(time) * 6, 18, 7, 0, TAU); x.fill();
      x.fillStyle = '#3fae4a'; x.fillRect(0, 30, 64, 10);
    } else {
      const id = x.createImageData(64, 40);
      const hue = Math.random();
      for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = v * (hue < .33 ? 1 : .5); id.data[i + 1] = v * (hue > .33 && hue < .66 ? 1 : .6); id.data[i + 2] = v; id.data[i + 3] = 255; }
      x.putImageData(id, 0, 0);
    }
    t.needsUpdate = true;
  };
  T.draw(0);
  return T;
}
let _clockFace = null;
function clockFaceTex() {
  if (_clockFace) return _clockFace;
  const [c, x] = cvs(128, 128);
  x.fillStyle = '#f6ecd2'; x.beginPath(); x.arc(64, 64, 62, 0, TAU); x.fill();
  x.lineWidth = 6; x.strokeStyle = '#3a2a1a'; x.stroke();
  x.fillStyle = '#3a2a1a'; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; x.fillRect(64 + Math.cos(a) * 48 - 3, 64 + Math.sin(a) * 48 - 3, 6, 6); }
  return (_clockFace = ctex(c));
}

// ---------------------------------------------------------------- tumbling objects (reactions)
function tumbler(obj, floor) { obj.userData.tb = { v: V3(), w: V3(), on: false, floor, home: obj.position.clone(), homeR: obj.rotation.clone() }; return obj; }
function kick(obj, vx, vy, vz, spin = 6) { const tb = obj.userData.tb; tb.on = true; tb.v.set(vx, vy, vz); tb.w.set(rand(-spin, spin), rand(-spin, spin), rand(-spin, spin)); }
function updTumble(obj, dt, bounds) {
  const tb = obj.userData.tb; if (!tb || !tb.on) return;
  tb.v.y -= 9.8 * dt;
  obj.position.addScaledVector(tb.v, dt);
  obj.rotation.x += tb.w.x * dt; obj.rotation.y += tb.w.y * dt; obj.rotation.z += tb.w.z * dt;
  if (obj.position.y < tb.floor) { obj.position.y = tb.floor; tb.v.y *= -0.35; tb.v.x *= 0.6; tb.v.z *= 0.6; tb.w.multiplyScalar(0.5); if (Math.abs(tb.v.y) < 0.4) { tb.v.set(0, 0, 0); tb.w.set(0, 0, 0); tb.on = false; } }
  if (bounds) {
    if (obj.position.x < bounds[0]) { obj.position.x = bounds[0]; tb.v.x = Math.abs(tb.v.x) * 0.5; }
    if (obj.position.x > bounds[1]) { obj.position.x = bounds[1]; tb.v.x = -Math.abs(tb.v.x) * 0.5; }
    if (obj.position.z < bounds[2]) { obj.position.z = bounds[2]; tb.v.z = Math.abs(tb.v.z) * 0.5; }
    if (obj.position.z > bounds[3]) { obj.position.z = bounds[3]; tb.v.z = -Math.abs(tb.v.z) * 0.5; }
  }
}
function resetTumble(obj) { const tb = obj.userData.tb; if (!tb) return; tb.on = false; obj.position.copy(tb.home); obj.rotation.copy(tb.homeR); }

// ---------------------------------------------------------------- room interiors
const ROOM_PALETTES = [
  ['#d9c7a0', '#a87c48'], ['#cfae9c', '#94564a'], ['#b9c4a6', '#6a8058'], ['#a9b9c6', '#526c86'],
  ['#d3b8b4', '#96626a'], ['#dccb9a', '#a58440'], ['#bdb4c2', '#74647e']
];
const QUIPS = {
  kitchen: ['MY POTS!', 'MY SOUP!', 'DINNER\'S RUINED!', 'CLANG?!'],
  tv: ['NOT DURING MY SHOW!', 'WHO THREW THAT?!', 'MY REMOTE!', 'HEY!!'],
  parrot: ['SQUAWK!!', 'POLLY WANTS PEACE!', 'GOODNESS ME!', 'INTRUDER!'],
  sleeper: ['WHAAAT?!', 'I WAS DREAMING!', 'IT\'S 7 PM!!', 'GRRR!'],
  library: ['SHHHHH!!', 'MY FIRST EDITION!', 'SILENCE!', 'CHAPTER 12 GONE!'],
  aquarium: ['MY FISH!', 'NEMO, NO!', 'SPLASH ZONE!', 'GLUB?!'],
  clocks: ['THE CLOCKS!', 'TICK... TOCK... NO!', 'MY CUCKOO!', 'TIME\'S UP, KID!'],
  vault: ['MY PRECIOUS SILENCE!', 'MY HOOPS!', 'IMPOSSIBLE!', 'ARGHHH!']
};

let MAT_ROOM = null;
function makeRoom(win, parent, disp, night) {
  const { w, h } = win;
  const RW = Math.max(w + 2.2, 3.4) + (win.room === 'vault' ? 1.4 : 0), RD = 3.2, RH = 3.0;
  const floorY = -h / 2 - 0.95, z0 = -0.4, back = z0 - RD;
  const g = new THREE.Group(); g.position.set(win.x, win.y, 0); parent.add(g);
  const pal = win.room === 'vault' ? ['#c9b27a', '#7c5a26'] : win.room === 'clocks' ? ['#c4a47c', '#75502e'] : pick(ROOM_PALETTES);
  const wt = roomWallTexture(pal[0], pal[1], (Math.random() * 3) | 0); disp.push(wt);
  const wall = std({ map: wt, roughness: 0.92, side: THREE.BackSide }); disp.push(wall);
  if (!TEX.floor) TEX.floor = floorTexture();
  if (!MAT_ROOM) MAT_ROOM = { floor: std({ map: TEX.floor, roughness: 0.42, side: THREE.BackSide }), ceil: std({ color: 0xe9e4da, roughness: 0.95, side: THREE.BackSide }) };
  const shellGeo = tboxGeo(RW, RH, RD); disp.push(shellGeo);
  const shell = new THREE.Mesh(shellGeo, [wall, wall, MAT_ROOM.ceil, MAT_ROOM.floor, wall, wall]); shell.position.set(0, floorY + RH / 2, z0 - RD / 2); g.add(shell);
  // skirting board, crown moulding and a framed print
  const trimM = TM(0xe8e2d6);
  box(RW, 0.13, 0.03, trimM, 0, floorY + 0.065, back + 0.015, g); box(RW, 0.09, 0.06, trimM, 0, floorY + RH - 0.045, back + 0.03, g);
  [-1, 1].forEach(d => box(0.03, 0.13, RD, trimM, d * (RW / 2 - 0.015), floorY + 0.065, z0 - RD / 2, g));
  // floor rug
  box(RW * 0.55, 0.01, 1.2, fabricMat(0x8a4038), 0, floorY + 0.01, -2.0, g);
  const R = { g, floorY, back, RW, RD, z0, items: [], people: [], upd: [], type: win.room, quips: QUIPS[win.room] || QUIPS.tv };
  const bounds = [-RW / 2 + 0.2, RW / 2 - 0.2, back + 0.2, z0 - 0.15];
  R.bounds = bounds;
  const add = (o, floor) => { tumbler(o, floor); R.items.push(o); return o; };
  const lamp = (x, z) => { const L = new THREE.Group(); L.position.set(x, floorY + RH - 0.05, z); g.add(L); box(0.02, 0.5, 0.02, silMat(), 0, -0.25, 0, L); mesh(G.cone(0.25, 0.25, 12, true), MT(0x3c4a44, 0.35, 0.6), 0, -0.55, 0, L); mesh(G.sph(0.09, 10, 8), BM(0xfff0cc), 0, -0.66, 0, L); R.upd.push((dt, t) => L.rotation.z = Math.sin(t * 1.3) * 0.04 + (L.userData.sw || 0) * Math.sin(t * 9)); return L; };
  const person = (o, x, y, z) => { const P = makePerson(Object.assign({}, o, { scale: (o.scale || 1) * 1.2 })); P.g.position.set(x, y, z); P.base = y; g.add(P.g); R.people.push(P); return P; };
  const T = win.room;
  if (T === 'kitchen') {
    box(RW * 0.8, 0.9, 0.6, silMat(0x4a2a3a), 0, floorY + 0.45, back + 0.35, g);
    box(RW * 0.8, 0.06, 0.64, silMat(0x7a5a6a), 0, floorY + 0.92, back + 0.35, g);
    box(RW * 0.6, 0.6, 0.35, silMat(0x4a2a3a), 0, floorY + 2.2, back + 0.2, g);
    lamp(0, -2.0);
    // table with a tower of pots
    box(1.3, 0.07, 0.7, silMat(0x5a3020), 0.1, floorY + 0.78, -1.35, g);
    [[-0.5, -0.28], [0.7, -0.28], [-0.5, 0.28], [0.7, 0.28]].forEach(([x, z]) => box(0.06, 0.78, 0.06, silMat(), x, floorY + 0.39, -1.35 + z, g));
    let yy = floorY + 0.82;
    [0.26, 0.23, 0.2, 0.17, 0.14].forEach((r, i) => {
      const p = new THREE.Group(); p.position.set(0.15 + (i % 2) * 0.03, yy + 0.1, -1.35); g.add(p);
      mesh(G.cyl(r, r * 0.92, 0.2, 14), MT(i % 2 ? 0xb4b8bc : 0xa86a42, 0.28, 0.95), 0, 0, 0, p);
      box(r * 2 + 0.16, 0.03, 0.04, silMat(), 0, 0.07, 0, p);
      add(p, floorY + 0.1); yy += 0.21;
    });
    person({ hat: 'chef' }, -0.9, floorY, -2.5);
    R.onHit = (big) => { R.items.forEach((p, i) => kick(p, rand(-2, 2), rand(1, 3.5), rand(-0.5, 1.6))); Sfx.pots(); R.fx = { kind: 'steam' }; };
  } else if (T === 'tv') {
    const tv = tvTexture(); disp.push(tv.tex); R.tv = tv;
    box(1.9, 0.5, 0.45, silMat(0x3a2030), 0, floorY + 0.25, back + 0.3, g);
    box(1.35, 0.82, 0.12, TM(0x17161a, { roughness: 0.3 }), 0, floorY + 0.98, back + 0.25, g);
    const scr = mesh(G.plane(1.2, 0.7), new THREE.MeshBasicMaterial({ map: tv.tex, toneMapped: false }), 0, floorY + 0.98, back + 0.32, g); disp.push(scr.material);
    box(2.0, 0.55, 0.25, silMat(0x5a2a4a), 0, floorY + 0.68, -1.45, g);
    box(2.0, 0.42, 0.75, silMat(0x4a2040), 0, floorY + 0.21, -1.9, g);
    box(0.25, 0.65, 0.8, silMat(0x5a2a4a), -1.05, floorY + 0.33, -1.85, g); box(0.25, 0.65, 0.8, silMat(0x5a2a4a), 1.05, floorY + 0.33, -1.85, g);
    const P = person({}, 0.35, floorY + 0.15, -1.75);
    const remote = add(box(0.2, 0.05, 0.08, TM(0x15101a), 1.05, floorY + 0.7, -1.7, g), floorY + 0.03);
    const fl = new THREE.Group(); fl.position.set(RW / 2 - 0.55, floorY, -2.3); g.add(fl);
    box(0.04, 1.5, 0.04, silMat(), 0, 0.75, 0, fl); mesh(G.cone(0.22, 0.3, 12, true), BM(0xffd9a0), 0, 1.55, 0, fl);
    R.floorLamp = fl;
    let flick = 0;
    R.upd.push((dt, t) => {
      if (tv.mode === 1) { flick -= dt; if (flick <= 0) { flick = 0.06; tv.draw(t); } tv.k -= dt; if (tv.k <= 0) { tv.mode = 0; tv.draw(t); } }
      else if (Math.random() < dt * 2) tv.draw(t);
      if (fl.userData.fall) { fl.userData.fall = Math.min(1, fl.userData.fall + dt * 2.5); fl.rotation.z = -smooth(fl.userData.fall) * 1.35; }
    });
    R.onHit = () => { tv.mode = 1; tv.k = 2.2; Sfx.tvStatic(); kick(remote, rand(-1, 1), 3, 1.2); fl.userData.fall = 0.01; setTimeout(() => Sfx.crash(), 300); R.fx = { kind: 'sparks' }; };
    R.resetExtra = () => { fl.userData.fall = 0; fl.rotation.z = 0; };
  } else if (T === 'parrot') {
    box(1.0, 0.5, 0.8, silMat(0x5a2a3a), -0.7, floorY + 0.25, -2.2, g); box(1.0, 0.8, 0.2, silMat(0x5a2a3a), -0.7, floorY + 0.75, -2.55, g);
    person({ hat: 'bun' }, -0.7, floorY + 0.2, -2.15);
    box(RW * 0.7, 0.05, 0.3, silMat(), 0, floorY + 1.8, back + 0.15, g);
    for (let i = 0; i < 4; i++) { const px = -RW * 0.3 + i * RW * 0.2; mesh(G.cyl(0.1, 0.07, 0.16, 8), TM(0xb0623c), px, floorY + 1.9, back + 0.15, g); mesh(G.sph(0.14, 8, 6), TM(0x3a6a3a), px, floorY + 2.05, back + 0.15, g); }
    const cage = new THREE.Group(); cage.position.set(0.75, floorY + RH - 0.2, -1.5); g.add(cage);
    box(0.02, 0.5, 0.02, silMat(), 0, -0.25, 0, cage);
    const cm = MT(0xb8924a, 0.3, 1);
    mesh(G.tor(0.28, 0.02, 4, 16), cm, 0, -0.55, 0, cage).rotation.x = Math.PI / 2;
    mesh(G.tor(0.28, 0.02, 4, 16), cm, 0, -1.1, 0, cage).rotation.x = Math.PI / 2;
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; box(0.015, 0.55, 0.015, cm, Math.cos(a) * 0.28, -0.82, Math.sin(a) * 0.28, cage); }
    const bird = new THREE.Group(); bird.position.set(0, -0.92, 0); cage.add(bird);
    mesh(G.sph(0.09, 10, 8), TM(0x3fd04a), 0, 0, 0, bird).scale.set(1, 1.3, 1);
    mesh(G.sph(0.06, 8, 6), TM(0xff4a3a), 0, 0.12, 0.02, bird); mesh(G.cone(0.03, 0.06, 6), TM(0xffd34d), 0, 0.11, 0.08, bird).rotation.x = Math.PI / 2;
    let sw = 0;
    R.upd.push((dt, t) => { sw *= Math.exp(-dt * 0.8); cage.rotation.z = Math.sin(t * 3.2) * (0.03 + sw); bird.position.y = -0.92 + (sw > 0.1 ? Math.abs(Math.sin(t * 20)) * 0.12 : 0); });
    R.onHit = () => { sw = 0.7; Sfx.chirp(); setTimeout(() => Sfx.chirp(), 900); R.fx = { kind: 'feathers', at: V3(0.75, floorY + RH - 1.1, -1.5), colors: [0x3fd04a, 0xff4a3a, 0xffd34d, 0xffffff] }; };
  } else if (T === 'sleeper') {
    box(2.0, 0.42, 1.0, silMat(0x4a2a5a), 0, floorY + 0.21, -2.2, g);
    box(0.12, 0.9, 1.0, silMat(0x3a2040), -1.02, floorY + 0.45, -2.2, g);
    const blanket = box(1.5, 0.22, 0.95, fabricMat(0x5a6a8c), 0.2, floorY + 0.52, -2.2, g);
    const pillow = box(0.45, 0.15, 0.55, fabricMat(0xeeeae2), -0.72, floorY + 0.5, -2.2, g);
    const P = makePerson({ hat: 'night', scale: 1.15 }); P.g.rotation.z = Math.PI / 2; P.g.position.set(-0.1, floorY + 0.55, -2.15); g.add(P.g); R.sleeper = P;
    let zz = 1, wake = 0;
    R.upd.push((dt, t) => {
      if (wake > 0) { wake -= dt; P.g.rotation.z = lerp(Math.PI / 2, 0, smooth(Math.min(1, (3 - wake) * 4))); P.g.position.y = floorY + 0.45 + Math.abs(Math.sin(t * 14)) * 0.25 * (wake > 1 ? 1 : wake); P.armL.rotation.z = -2.6; P.armR.rotation.z = 2.6 + Math.sin(t * 20) * 0.3; if (wake <= 0) { P.g.rotation.z = Math.PI / 2; P.g.position.y = floorY + 0.55; P.armL.rotation.z = P.armR.rotation.z = 0; } return; }
      P.body.scale.x = 1 + Math.sin(t * 1.6) * 0.05;
      zz -= dt; if (zz <= 0 && R.worldPos) { zz = 1.6; popText('Z', R.worldPos.clone().add(V3(-0.3, 0.4, 0.3)), { size: 70, scale: 0.45, life: 1.8, vy: 0.4, colors: ['#ffffff', '#b8c8ff'] }); }
    });
    R.onHit = () => { wake = 3; R.fx = { kind: 'feathers', at: V3(-0.72, floorY + 0.6, -2.2), colors: [0xffffff, 0xf0f0ff] }; Sfx.crash(); };
    R.resetExtra = () => { wake = 0; };
  } else if (T === 'library') {
    const cols = [0x8a2a3a, 0x2a5a8a, 0x3a7a3a, 0xa07a2a, 0x5a3a8a, 0x2a2a3a];
    [-1, 1].forEach(sd => {
      const sx = sd * (RW / 2 - 0.75);
      box(1.2, 2.3, 0.35, silMat(0x3a1e28), sx, floorY + 1.15, back + 0.2, g);
      for (let row = 0; row < 4; row++) {
        box(1.1, 0.04, 0.3, silMat(0x5a3a40), sx, floorY + 0.35 + row * 0.55, back + 0.28, g);
        let bx = sx - 0.48;
        while (bx < sx + 0.46) { const bw = rand(0.06, 0.11), bh = rand(0.3, 0.44); const b = box(bw, bh, 0.24, TM(pick(cols)), bx + bw / 2, floorY + 0.37 + row * 0.55 + bh / 2, back + 0.3, g); if (row > 0 && Math.random() < 0.6) add(b, floorY + 0.06); bx += bw + 0.01; }
      }
    });
    box(0.9, 0.5, 0.8, silMat(0x6a2a3a), 0.1, floorY + 0.25, -1.9, g); box(0.9, 0.7, 0.2, silMat(0x6a2a3a), 0.1, floorY + 0.7, -2.25, g);
    const P = person({}, 0.1, floorY + 0.2, -1.95); box(0.35, 0.25, 0.04, TM(0xf0e0c0), 0, 0.85, 0.25, P.g);
    lamp(-0.4, -1.6);
    R.onHit = () => { R.items.forEach(b => { if (Math.random() < 0.55) kick(b, rand(-1.5, 1.5), rand(0.5, 2.5), rand(0.8, 2.2)); }); Sfx.crash(); R.fx = { kind: 'paper' }; };
  } else if (T === 'aquarium') {
    box(1.8, 0.7, 0.6, silMat(0x3a2030), 0, floorY + 0.35, -2.4, g);
    const tank = box(1.7, 0.95, 0.55, std({ color: 0x6ac0d8, transparent: true, opacity: 0.34, roughness: 0.04 }), 0, floorY + 1.18, -2.4, g); disp.push(tank.material);
    box(1.72, 0.05, 0.57, TM(0x2a3a5a), 0, floorY + 1.67, -2.4, g);
    const fish = [];
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Group(); g.add(f);
      mesh(G.sph(0.07, 8, 6), TM(i % 2 ? 0xff7a1c : 0xffd34d), 0, 0, 0, f).scale.set(1.5, 1, 0.6);
      mesh(G.cone(0.05, 0.08, 6), TM(0xff5a1c), -0.12, 0, 0, f).rotation.z = Math.PI / 2;
      f.userData.ph = Math.random() * TAU; f.userData.sp = rand(0.6, 1.2); fish.push(f);
      tumbler(f, floorY + 0.05);
    }
    person({}, -RW / 2 + 0.9, floorY, -2.0);
    let jumping = 0;
    R.upd.push((dt, t) => {
      fish.forEach((f, i) => {
        if (f.userData.tb.on) { updTumble(f, dt, bounds); return; }
        if (jumping > 0) return;
        const a = t * f.userData.sp + f.userData.ph;
        f.position.set(Math.sin(a) * 0.65, floorY + 1.0 + Math.sin(a * 1.7) * 0.25, -2.4 + Math.cos(a * 0.7) * 0.12); f.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI;
      });
      if (jumping > 0) jumping -= dt;
      if (Math.random() < dt * 3 && R.worldPos) FX.drop.emit({ x: R.worldPos.x + rand(-0.6, 0.6), y: R.worldPos.y + floorY + 0.8, z: -2.4, n: 1, speed: 0.1, up: 0.5, grav: -0.3, life: 1.2, size: 0.05, colors: [0xd8f4ff] });
    });
    R.onHit = () => { fish.forEach(f => { kick(f, rand(-1.5, 1.5), rand(2.5, 4), rand(0.5, 1.5), 10); }); jumping = 2.5; Sfx.splash(); R.fx = { kind: 'water', at: V3(0, floorY + 1.7, -2.4) }; };
    R.resetExtra = () => { jumping = 0; fish.forEach(f => f.userData.tb.on = false); };
  } else if (T === 'clocks' || T === 'vault') {
    const face = clockFaceTex();
    const clocks = [];
    const spots = T === 'vault' ? [[-1.9, 1.95, 0.32], [1.9, 1.95, 0.32], [0, 2.45, 0.26]] : [[-1.1, 1.9, 0.3], [0, 2.2, 0.36], [1.1, 1.85, 0.26], [-0.55, 1.35, 0.2], [0.65, 1.3, 0.22]];
    spots.forEach(([x, y, r]) => {
      const c = new THREE.Group(); c.position.set(x, floorY + y, back + 0.05); g.add(c);
      mesh(G.cyl(r + 0.04, r + 0.04, 0.06, 20), silMat(0x5a3a20), 0, 0, 0, c).rotation.x = Math.PI / 2;
      const fm = std({ map: face, roughness: 0.3 }); disp.push(fm);
      mesh(G.plane(r * 2, r * 2), fm, 0, 0, 0.035, c);
      const hh = new THREE.Group(), mh = new THREE.Group(); hh.position.z = mh.position.z = 0.045; c.add(hh); c.add(mh);
      box(0.03, r * 0.55, 0.01, TM(0x1b0f22), 0, r * 0.27, 0, hh); box(0.02, r * 0.8, 0.01, TM(0x1b0f22), 0, r * 0.4, 0, mh);
      hh.rotation.z = rand(0, TAU); mh.rotation.z = rand(0, TAU);
      clocks.push({ hh, mh, c });
    });
    // grandfather clock with pendulum
    const gx = T === 'vault' ? RW / 2 - 0.5 : -RW / 2 + 0.55;
    box(0.6, 2.2, 0.4, silMat(0x4a2a18), gx, floorY + 1.1, back + 0.25, g);
    const gf = std({ map: face, roughness: 0.3 }); disp.push(gf); mesh(G.plane(0.42, 0.42), gf, gx, floorY + 1.85, back + 0.46, g);
    const pend = new THREE.Group(); pend.position.set(gx, floorY + 1.5, back + 0.46); g.add(pend);
    box(0.02, 0.7, 0.01, MT(0xd0a040, 0.3, 1), 0, -0.35, 0, pend); mesh(G.cyl(0.09, 0.09, 0.02, 14), MT(0xe8b030, 0.2, 1), 0, -0.72, 0, pend).rotation.x = Math.PI / 2;
    // cuckoo clock
    const ck = new THREE.Group(); ck.position.set(T === 'vault' ? -RW / 2 + 0.6 : RW / 2 - 0.55, floorY + 1.9, back + 0.1); g.add(ck);
    box(0.45, 0.45, 0.2, silMat(0x6a3a1a), 0, 0, 0, ck); const roof = mesh(G.cone(0.38, 0.25, 4), silMat(0x4a2a10), 0, 0.33, 0, ck); roof.rotation.y = Math.PI / 4;
    const bird = mesh(G.sph(0.07, 8, 6), TM(0xffd34d), 0, 0.05, 0.02, ck); mesh(G.cone(0.03, 0.06, 6), TM(0xff7a1c), 0, 0.05, 0.1, bird).rotation.x = Math.PI / 2;
    let wild = 0, cuckoo = 0;
    R.upd.push((dt, t) => {
      const sp = wild > 0 ? 18 : 0;
      if (wild > 0) wild -= dt;
      clocks.forEach((c, i) => { if (sp) { c.mh.rotation.z -= sp * dt; c.hh.rotation.z -= sp * dt / 4; c.c.rotation.z = Math.sin(t * 40 + i) * 0.08; } else { c.mh.rotation.z = -Math.floor(t + i) * TAU / 60; c.c.rotation.z = 0; } });
      pend.rotation.z = Math.sin(t * Math.PI) * (wild > 0 ? 0.7 : 0.25);
      if (cuckoo > 0) { cuckoo -= dt; bird.position.z = 0.02 + Math.sin(Math.min(1, (1.6 - cuckoo) * 3) * Math.PI / 2) * 0.3 * (cuckoo > 0.3 ? 1 : cuckoo / 0.3); }
    });
    if (T === 'clocks') {
      box(1.4, 0.8, 0.6, silMat(0x3a2030), 0.4, floorY + 0.4, -2.3, g);
      person({ hat: 'cap' }, 0.3, floorY, -1.8);
      R.onHit = () => { wild = 2.2; cuckoo = 1.6; Sfx.cuckoo(); R.fx = { kind: 'gears' }; };
    } else {
      // the stolen golden hoops glowing on the back wall
      const hoops = [];
      [-1.15, 0, 1.15].forEach((x, i) => { const hp = makeHoop(true, 0.8); hp.position.set(x, floorY + 1.15 + (i === 1 ? 0.25 : 0), back + 0.1); g.add(hp); hoops.push(hp); });
      R.hoops = hoops;
      const glow = mesh(G.plane(RW * 0.9, 1.6), new THREE.MeshBasicMaterial({ map: TEX_SOFT, color: 0xffc400, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }), 0, floorY + 1.5, back + 0.3, g); disp.push(glow.material);
      const door = new THREE.Group(); door.position.set(-RW / 2 + 0.02, floorY + 1.1, -2.0); door.rotation.y = Math.PI / 2; g.add(door);
      mesh(G.cyl(0.85, 0.85, 0.12, 24), MT(0xa8aeb6, 0.3, 1), 0, 0, 0, door).rotation.x = Math.PI / 2;
      for (let i = 0; i < 3; i++) box(0.9, 0.06, 0.06, MT(0x6a7078, 0.35, 1), 0, 0, 0.09, door).rotation.z = i * Math.PI / 3;
      const V = person({ hat: 'vance', scale: 1.08 }, 0, floorY, -2.0); R.vance = V;
      let pace = 0;
      R.upd.push((dt, t) => { if (V.jump > 0) return; pace += dt; V.g.position.x = Math.sin(pace * 0.8) * 1.0; V.g.rotation.y = Math.cos(pace * 0.8) > 0 ? 0.4 : -0.4; glow.material.opacity = 0.4 + Math.sin(t * 3) * 0.15; hoops.forEach((h, i) => h.rotation.y = Math.sin(t * 1.5 + i) * 0.1); });
      R.onHit = (final) => { wild = 2.2; cuckoo = 1.6; Sfx.grumble(); R.fx = { kind: final ? 'glass' : 'gears' }; };
    }
  }
  R.react = (big) => {
    R.people.forEach(p => p.react(big));
    if (R.onHit) R.onHit(big);
  };
  R.reset = () => { R.items.forEach(resetTumble); if (R.resetExtra) R.resetExtra(); };
  R.update = (dt, t) => {
    R.items.forEach(o => updTumble(o, dt, bounds));
    R.people.forEach(p => p.update(dt, t));
    R.upd.forEach(f => f(dt, t));
  };
  R.worldPos = V3(win.x, win.y, 0);
  return R;
}

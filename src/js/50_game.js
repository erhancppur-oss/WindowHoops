// =====================================================================
//  Gameplay: ball physics, swipe input, scoring, juice, camera
// =====================================================================
const GRAV = 9.8, THETA = 50 * Math.PI / 180;
const _acc = V3(), _tmp = V3(), _q = new THREE.Quaternion(), _axis = V3();

// ---------------------------------------------------------------- the basketball
const Ball = {
  group: new THREE.Group(), mesh: null, mat: null, wallSh: null, groundSh: null,
  pos: V3(), vel: V3(), spin: 0, state: 'held', t: 0, outT: 0, inT: 0, T: null, flags: {}, squashT: 1, squashAxis: 'z', shotId: 0,
  init() {
    this.mat = std({ color: 0xffffff, map: ballTexture('classic'), normalMap: ballNormalTex(), roughness: 0.55 }); this.mat.normalScale.set(0.85, 0.85);
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 48, 32), this.mat); this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.group.add(this.mesh); scene.add(this.group);
    const shm = () => new THREE.MeshBasicMaterial({ map: TEX_SOFT, color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false });
    this.wallSh = new THREE.Mesh(G.plane(1, 1), shm()); scene.add(this.wallSh);
    this.groundSh = new THREE.Mesh(G.plane(1, 1), shm()); this.groundSh.rotation.x = -Math.PI / 2; scene.add(this.groundSh);
    this.setSkin(Save.data.skin);
  },
  setSkin(id) {
    const s = SKINS.find(k => k.id === id) || SKINS[0];
    this.skin = s;
    this.mat.map = ballTexture(s.id);
    const m = this.mat, glow = s.glow && !s.gold;
    m.emissive.copy(lin(glow ? 0xffffff : 0)); m.emissiveMap = glow ? m.map : null; m.emissiveIntensity = glow ? 1.1 : 0;
    m.metalness = s.gold ? 1 : s.disco ? 0.95 : 0; m.roughness = s.gold ? 0.26 : s.disco ? 0.14 : s.melon ? 0.32 : s.clock ? 0.4 : 0.55; m.normalScale.setScalar(s.disco || s.clock ? 0.15 : s.melon ? 0.3 : 0.85);
    this.tone();
    this.mat.needsUpdate = true;
  },
  // the ball must stay readable at night
  tone() { this.mat.envMapIntensity = ENV_I * (this.mat.metalness > 0.5 ? 1.6 : 1.15) * (NIGHT ? 3 : 1); },
  rest() { const E = World.E; return V3(0, E - 0.32, 7.4); },
  reset() {
    this.state = 'held'; this.pos.copy(this.rest()); this.vel.set(0, 0, 0); this.spin = 0; this.t = 0; this.outT = 0; this.inT = 0; this.T = null; this.flags = {};
    this.mesh.quaternion.identity(); this.group.scale.set(1, 1, 1); this.group.visible = true;
    this.shotId++;
  },
  squash(axis, amt = 0.3) { this.squashT = 0; this.squashAxis = axis; this.squashAmt = amt; },
  visuals(dt, t) {
    const p = this.pos;
    if (this.state === 'held') { p.copy(this.rest()); p.y += Math.sin(t * 2.2) * 0.03; this.mesh.rotation.y += dt * 0.6; }
    this.group.position.copy(p);
    // spin
    const sp = this.vel.length();
    if (this.state !== 'held' && sp > 0.1) {
      _axis.set(1, 0, 0); _q.setFromAxisAngle(_axis, -(sp / BALL_R) * 0.25 * dt); this.mesh.quaternion.premultiply(_q);
      if (Math.abs(this.spin) > 0.05) { _axis.set(0, 1, 0); _q.setFromAxisAngle(_axis, this.spin * 18 * dt); this.mesh.quaternion.premultiply(_q); }
    }
    // squash & stretch
    if (this.squashT < 1) {
      this.squashT = Math.min(1, this.squashT + dt / 0.18);
      const k = this.squashT, a = this.squashAmt * Math.pow(1 - k, 2) * Math.cos(k * 9);
      const s = this.group.scale; s.set(1 + a * 0.5, 1 + a * 0.5, 1 + a * 0.5);
      s[this.squashAxis] = 1 - a;
    } else if (this.state === 'flying' && sp > 9) { const a = Math.min(0.12, (sp - 9) * 0.02); this.group.scale.set(1 - a * 0.4, 1 - a * 0.4, 1 + a); }
    else this.group.scale.set(1, 1, 1);
    // projected shadows: on the brick wall (sun from the upper-left) and on the ground
    const ws = this.wallSh, inFront = p.z > 0.05 && this.state !== 'in' && !sun.castShadow;
    if (inFront) {
      const sx = p.x + p.z * 0.5, sy = p.y - p.z * 0.75;
      const op = clamp(1 - p.z / 7, 0, 1) * 0.5 * (1 - NIGHT * 0.6);
      ws.visible = op > 0.02 && sy > 0.3; ws.position.set(sx, sy, 0.025); const sz = 0.42 + p.z * 0.06; ws.scale.set(sz, sz * 0.9, 1); ws.material.opacity = op;
    } else ws.visible = false;
    const gy = (World.act > 1 && p.z > 7.3 && p.z < 9.7) ? World.E - 1.6 + 0.05 : (p.z > 0 && p.z < 3 ? 0.17 : (p.z > 10 && p.z < 13 ? 0.17 : 0.012));
    const hgt = p.y - gy;
    this.groundSh.visible = this.state !== 'in' && hgt < 5 && hgt > -0.1;
    this.groundSh.position.set(p.x, gy, p.z); const gs = 0.36 + hgt * 0.08; this.groundSh.scale.set(gs, gs, 1); this.groundSh.material.opacity = clamp(0.5 - hgt * (sun.castShadow ? 0.5 : 0.1), 0, 0.5);
  }
};

// ---------------------------------------------------------------- aiming guide
const Guide = {
  pts: null, geo: null, ret: null, N: 44,
  init() {
    this.geo = new THREE.BufferGeometry(); this.arr = new Float32Array(this.N * 3);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.arr, 3));
    this.pts = new THREE.Points(this.geo, new THREE.PointsMaterial({ map: TEX_SOFT, size: 0.12, color: 0xffffff, toneMapped: false, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false }));
    this.pts.renderOrder = 10; this.pts.frustumCulled = false; this.pts.visible = false; scene.add(this.pts);
    this.ret = new THREE.Mesh(G.tor(0.2, 0.025, 6, 24), BM(0xffffff, { transparent: true, opacity: 0.85, depthTest: false })); this.ret.renderOrder = 10; this.ret.visible = false; scene.add(this.ret);
  },
  show(aim) {
    const frac = Game.cfg.guide == null ? 1 : Game.cfg.guide;
    if (!aim || frac <= 0) { this.hide(); return; }
    const p = Ball.rest(), v = launchVel(aim);
    let n = 0, t = 0; const dt = 1 / 60; let hit = null;
    const path = [];
    for (let i = 0; i < 200 && n < 400; i++) {
      _acc.set(-aim.spin * 3.4, -GRAV, 0);
      v.addScaledVector(_acc, dt); p.addScaledVector(v, dt); t += dt;
      if (i % 2 === 0) path.push(p.clone());
      if (p.z <= BALL_R) { hit = p.clone(); break; }
      if (p.y < World.E - 3) break;
    }
    const count = Math.max(2, Math.floor(path.length * frac));
    const step = Math.max(1, Math.ceil(count / this.N));
    let k = 0;
    for (let i = 0; i < count && k < this.N; i += step, k++) { this.arr[k * 3] = path[i].x; this.arr[k * 3 + 1] = path[i].y; this.arr[k * 3 + 2] = path[i].z; }
    this.geo.setDrawRange(0, k); this.geo.attributes.position.needsUpdate = true;
    this.pts.visible = true;
    this.pts.material.opacity = 0.9;
    if (hit && Game.cfg.reticle) { this.ret.visible = true; this.ret.position.set(hit.x, hit.y, 0.06); } else this.ret.visible = false;
  },
  hide() { if (this.pts) this.pts.visible = false; if (this.ret) this.ret.visible = false; }
};

function launchVel(a) {
  const v = 7.6 + 4.6 * a.p;
  const vh = v * Math.cos(THETA);
  return V3(vh * Math.sin(a.ang) + a.spin * 1.6, v * Math.sin(THETA), -vh * Math.cos(a.ang));
}

// ---------------------------------------------------------------- swipe input
const Input = {
  down: false, path: [], id: null, aim: null,
  init() {
    canvas.addEventListener('pointerdown', e => this.start(e));
    window.addEventListener('pointermove', e => this.move(e));
    window.addEventListener('pointerup', e => this.end(e));
    window.addEventListener('pointercancel', e => this.end(e, true));
  },
  local(e) { const r = wrap.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }; },
  start(e) {
    Sfx.init();
    if (Game.mode !== 'play' || Ball.state !== 'held' || Game.lock > 0) return;
    this.down = true; this.id = e.pointerId; this.path = [this.local(e)]; this.aim = null;
    $('hint').classList.add('hidden');
  },
  move(e) {
    if (!this.down || e.pointerId !== this.id) return;
    this.path.push(this.local(e)); if (this.path.length > 80) this.path.splice(1, 1);
    this.aim = this.compute();
    $('power').classList.toggle('on', !!this.aim.valid);
    $('powerFill').style.height = (this.aim.p * 100).toFixed(0) + '%';
    if (this.aim.valid) Guide.show(this.aim); else Guide.hide();
  },
  end(e, cancel) {
    if (!this.down || e.pointerId !== this.id) return;
    this.down = false;
    $('power').classList.remove('on'); Guide.hide();
    if (cancel || Game.mode !== 'play' || Ball.state !== 'held') return;
    this.path.push(this.local(e));
    const a = this.compute();
    if (a.valid) Game.throwBall(a);
  },
  compute() {
    const s = this.path[0], e = this.path[this.path.length - 1], H = VIEW_H;
    const dx = (e.x - s.x) / H, dy = (s.y - e.y) / H;
    const p = clamp((dy - 0.03) / 0.4, 0, 1);
    const ang = clamp(Math.atan2(dx, Math.max(dy, 0.02)) * 0.85, -0.42, 0.42);
    let dev = 0;
    const L = Math.hypot(e.x - s.x, e.y - s.y);
    if (L > 30) {
      const nx = -(e.y - s.y) / L, ny = (e.x - s.x) / L;
      for (const q of this.path) { const d = ((q.x - s.x) * nx + (q.y - s.y) * ny) / L; if (Math.abs(d) > Math.abs(dev)) dev = d; }
    }
    const spin = Math.abs(dev) < 0.06 ? 0 : clamp((dev - Math.sign(dev) * 0.06) * 3.2, -1, 1);
    return { p, ang, spin, valid: dy > 0.05 };
  }
};

// ---------------------------------------------------------------- game state
const Game = {
  mode: 'menu', cfg: null, idx: 0, endless: false, endlessN: 0,
  balls: 5, maxBalls: 5, scores: 0, misses: 0, score: 0, streak: 0, usedContinue: false, lock: 0,
  timeScale: 1, freeze: 0, shake: 0, slow: false, slowAmt: 0, camIntro: 0, worldT: 0, finaleT: -1, flyHoops: [],

  startLevel(i) {
    this.endless = false; this.idx = i; this.cfg = LEVELS[i];
    this.prepare();
    const lines = DIALOGS[this.cfg.id];
    const go = () => UI.levelCard(this.cfg, () => this.begin());
    if (lines && !Save.data.seen[this.cfg.id]) { Save.data.seen[this.cfg.id] = 1; Save.save(); UI.dialog(lines, go); }
    else go();
  },
  startEndless() {
    this.endless = true; this.endlessN = 0; this.cfg = endlessLevel(0);
    this.prepare();
    UI.levelCard({ id: 'NIGHT SHIFT', name: 'Endless Mode', tip: 'Every basket refunds the ball. Every 4th basket earns a bonus ball. How long can you last?' }, () => this.begin());
  },
  prepare() {
    clearPopups(); Debris.clear(); for (const k in FX) FX[k].clear();
    World.build(this.cfg);
    this.balls = 5; this.maxBalls = this.endless ? 7 : 5; this.scores = 0; this.misses = 0; this.score = 0; this.streak = 0; this.usedContinue = false; this.slow = false; this.slowAmt = 0; this.timeScale = 1;
    Ball.reset(); this.camIntro = 1; this.finaleT = -1;
    this.mode = 'intro';
    UI.hud(true); UI.updateHUD();
    Music.intensity = 0;
  },
  begin() {
    this.mode = 'play'; this.lock = 0.15;
    if ((this.cfg.id === 1 && !Save.data.shots) || this.cfg.id === 1) $('hint').classList.remove('hidden');
  },
  restart() { if (this.endless) this.startEndless(); else { this.prepare(); this.begin(); } },

  throwBall(a) {
    Ball.vel.copy(launchVel(a)); Ball.spin = a.spin; Ball.state = 'flying'; Ball.t = 0; Ball.flags = { curve: Math.abs(a.spin) > 0.35 };
    Ball.squash('y', -0.25);
    this.balls--; Save.data.shots++;
    Sfx.whoosh(a.p); Bridge.vibrate(12);
    UI.updateHUD();
    $('hint').classList.add('hidden');
  },

  // ------------------------------------------------ physics
  physics(dt) {
    const B = Ball;
    if (B.state === 'held') return;
    B.t += dt;
    const n = Math.max(1, Math.ceil(dt / (1 / 240))), h = dt / n;
    for (let i = 0; i < n; i++) {
      if (this.freeze > 0) break;
      const st = B.state;
      _acc.set(0, -GRAV, 0);
      if (st === 'flying' || st === 'out') {
        _acc.x += -B.spin * 3.4 * (st === 'flying' ? 1 : 0) + World.wind;
        if (World.updraft) World.updraft(B.pos, _acc, World.time);
      }
      B.vel.addScaledVector(_acc, h);
      B.vel.multiplyScalar(1 - 0.03 * h);
      const pz = B.pos.z;
      B.pos.addScaledVector(B.vel, h);
      if (st === 'flying' || st === 'out') {
        this.collide();
        if (B.state === 'flying' && B.vel.z < 0 && pz > BALL_R && B.pos.z <= BALL_R) this.facade();
        else if (B.state === 'out' && B.pos.z < BALL_R && B.pos.y < 14) { B.pos.z = BALL_R; if (B.vel.z < 0) B.vel.z = -B.vel.z * 0.4; }
        this.ground();
      } else if (st === 'in') this.roomPhysics();
    }
    // end-of-shot rules
    if (B.state === 'flying') {
      if (B.pos.y < World.E - 2.8 && B.vel.y < 0 && B.pos.z > 1) { B.state = 'out'; this.missLabel('AIRBALL!'); }
      if (B.t > 6 || B.pos.z > 15 || Math.abs(B.pos.x) > 12) this.endShot(false);
    }
    if (B.state === 'out') { B.outT += dt; if (B.outT > 1.25) this.endShot(false); }
    if (B.state === 'in') { if (B.flags.scored) { B.inT += dt; if (B.inT > 1.5) this.endShot(true); } else if (B.t > 6) this.endShot(false); }
    // slow-motion near the winning shot
    if (B.state === 'flying' && !this.slow && B.pos.z < 1.6 && B.vel.z < 0 && this.wouldWin() && this.predictIn()) { this.slow = true; }
    if (B.state !== 'flying' && this.slow && B.state !== 'in') this.slow = false;
  },
  wouldWin() { return !this.endless && this.scores + 1 >= this.cfg.goal; },
  predictIn() {
    const B = Ball, t = (B.pos.z - BALL_R) / -B.vel.z;
    const x = B.pos.x + B.vel.x * t, y = B.pos.y + B.vel.y * t - 0.5 * GRAV * t * t;
    return World.targets.some(T => x > T.x0 + T.blockL && x < T.x1 - T.blockR && y > T.y0 && y < T.y1);
  },
  collide() {
    const B = Ball, p = B.pos, R = BALL_R;
    for (const c of World.colliders) {
      if (c.kind === 'pot' && !c.alive) continue;
      if (c.lastShot === B.shotId && (c.kind === 'laundry' || c.kind === 'cat' || c.kind === 'washer')) continue;
      _tmp.set(clamp(p.x, c.min.x, c.max.x), clamp(p.y, c.min.y, c.max.y), clamp(p.z, c.min.z, c.max.z));
      const dx = p.x - _tmp.x, dy = p.y - _tmp.y, dz = p.z - _tmp.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= R * R) continue;
      const d = Math.sqrt(d2);
      const n = d > 1e-5 ? V3(dx / d, dy / d, dz / d) : V3(0, 0, 1);
      c.lastShot = B.shotId;
      if (c.kind === 'pot') {
        c.alive = false; c.mesh.visible = false; B.flags.messy = true;
        const cp = c.mesh.position;
        Debris.pot(cp.x, cp.y, cp.z, B.vel.z);
        FX.bits.emit({ x: cp.x, y: cp.y + 0.45, z: cp.z, n: 26, speed: 2.4, up: 1.4, drag: 1.6, grav: 4, sway: 3, life: 1.4, size: 0.05, colors: [0x4d7a35, 0x3c662c, 0xc8384a, 0xe8c040] });
        FX.smoke.emit({ x: cp.x, y: cp.y + 0.3, z: cp.z, n: 9, speed: 0.9, up: 0.3, grav: 0.2, drag: 1.5, life: 1.3, size: 0.3, size2: 0.75, colors: [0x7a6250, 0x9a7c64] });
        Sfx.shatter(1); this.freeze = 0.035; this.shake = Math.max(this.shake, 0.08); Bridge.vibrate(20);
        popText('SMASH!', V3(cp.x, cp.y + 0.9, 0.6), { scale: 0.8, colors: ['#ffd0a0', '#c4643a'] });
        B.vel.multiplyScalar(0.84); B.vel.y += 0.5;
        continue;
      }
      if (c.kind === 'laundry') {
        B.flags.hit = true; c.item.sv += -B.vel.z * 0.35;
        B.vel.multiplyScalar(0.16); B.vel.z = Math.abs(B.vel.z) + 0.4; B.state = 'out';
        Sfx.fwump(); this.shake = Math.max(this.shake, 0.04);
        popText('LAUNDRY\'D!', V3(p.x, p.y + 0.6, p.z + 0.4), { scale: 0.85, colors: ['#ffffff', '#8ad0ff'] });
        continue;
      }
      // solid bounce
      p.copy(_tmp).addScaledVector(n, R + 0.001);
      const vn = B.vel.dot(n);
      if (vn < 0) { B.vel.addScaledVector(n, -(1 + c.e) * vn); B.vel.multiplyScalar(0.9); }
      B.squash(Math.abs(n.y) > Math.abs(n.z) ? 'y' : (Math.abs(n.x) > Math.abs(n.z) ? 'x' : 'z'));
      if (c.kind === 'sill') { B.flags.rim = true; Sfx.sill(); this.freeze = 0.02; continue; }
      B.flags.hit = true;
      if (c.kind === 'cat') {
        const C = c.cat; C.swat = 0.6;
        B.vel.set(rand(-2, 2), 3.4, Math.max(3.5, Math.abs(B.vel.z) * 0.6)); B.state = 'out';
        Sfx.meow(true); this.freeze = 0.06; this.shake = Math.max(this.shake, 0.12); Bridge.vibrate(35);
        popText('CAT BLOCKED!', V3(p.x, p.y + 0.8, 0.8), { scale: 0.95, colors: ['#ffe0a0', '#ff6a1c'] });
        FX.conf.emit({ x: p.x, y: p.y, z: p.z, n: 14, speed: 1.3, grav: 0.7, drag: 2, sway: 3, life: 1.3, size: 0.028, colors: [0xc9803c, 0xe8d8c0] });
      } else if (c.kind === 'washer') {
        B.state = 'out'; Sfx.thud(); Sfx.splash(); this.freeze = 0.04; this.shake = Math.max(this.shake, 0.1);
        if (World.washer) World.washer.man.wave = 1.4;
        FX.drop.emit({ x: p.x, y: p.y, z: p.z, n: 46, speed: 3, up: 1.6, life: 1.0, size: 0.05, size2: 0.03, colors: [0xe8f4fa, 0xc8dce6] });
        popText('WASHER BLOCK!', V3(p.x, p.y + 0.8, 1.2), { scale: 0.9, colors: ['#d8f4ff', '#3fa4ff'] });
      } else { B.state = 'out'; Sfx.play('metal', { vol: 0.7 }); this.freeze = 0.04; this.shake = Math.max(this.shake, 0.08); }
    }
  },
  facade() {
    const B = Ball, p = B.pos, R = BALL_R;
    let res = 'wall', T = null;
    for (const t of World.targets) {
      if (p.x > t.x0 && p.x < t.x1 && p.y > t.y0 && p.y < t.y1) {
        T = t;
        const ex0 = t.x0 + t.blockL, ex1 = t.x1 - t.blockR;
        if (p.x < ex0 || p.x > ex1) { res = 'shutter'; break; }
        const m = Math.min(p.x - ex0, ex1 - p.x, p.y - t.y0, t.y1 - p.y);
        res = m >= R * 0.75 ? 'in' : 'rim'; break;
      }
      if (p.x > t.x0 - R && p.x < t.x1 + R && p.y > t.y0 - R && p.y < t.y1 + R) { res = 'close'; T = t; }
    }
    if (res === 'in' || res === 'rim') {
      B.state = 'in'; B.T = T; B.inT = 0;
      if (res === 'rim') {
        B.flags.rim = true; Sfx.clang(); this.freeze = 0.04; this.shake = Math.max(this.shake, 0.07); Bridge.vibrate(15);
        const ex0 = T.x0 + T.blockL, ex1 = T.x1 - T.blockR;
        if (p.x - ex0 < R) B.vel.x += 1.2; else if (ex1 - p.x < R) B.vel.x -= 1.2;
        if (p.y - T.y0 < R) B.vel.y += 1.4; else if (T.y1 - p.y < R) B.vel.y -= 1.2;
        B.vel.multiplyScalar(0.8);
      }
      return;
    }
    B.state = 'out';
    p.z = R; B.vel.z = Math.abs(B.vel.z) * (res === 'shutter' ? 0.45 : 0.42); B.vel.x *= 0.75;
    B.squash('z', 0.32);
    if (res === 'shutter') {
      if (T && T.shutter && T.shutter.steel) Sfx.steel(); else Sfx.wood(); this.freeze = 0.03; this.shake = Math.max(this.shake, 0.12); Bridge.vibrate(30);
      popText('SHUTTER SLAM!', V3(p.x, p.y + 0.7, 0.7), { scale: 0.9, colors: ['#ffffff', '#a0a8b8'] });
      FX.bits.emit({ x: p.x, y: p.y, z: 0.2, n: 12, speed: 2.2, life: 0.8, size: 0.035, colors: [0x6a5040, 0xc8bca4] }); FX.smoke.emit({ x: p.x, y: p.y, z: 0.2, n: 4, speed: 0.6, grav: 0.1, drag: 2, life: 0.8, size: 0.2, size2: 0.45, colors: [0xb8a890] });
    } else if (res === 'close') {
      Sfx.clang(); this.freeze = 0.04; this.shake = Math.max(this.shake, 0.06);
      popText('SO CLOSE!', V3(p.x, p.y + 0.7, 0.7), { scale: 0.8, colors: ['#ffffff', '#ff9aa8'] });
      B.vel.x += Math.sign(p.x - T.x) * 1.2;
    } else {
      Sfx.thud(); this.shake = Math.max(this.shake, 0.05); Bridge.vibrate(10);
      Debris.scuff(p.x, p.y); Debris.chips(p.x, p.y, 7);
      FX.smoke.emit({ x: p.x, y: p.y, z: 0.12, n: 9, speed: 0.9, grav: 0.12, drag: 2.2, life: 1.2, size: 0.18, size2: 0.55, dir: V3(0, 0, 0.5), spread: 1, colors: [0xb08a74, 0xc4a690] });
      FX.bits.emit({ x: p.x, y: p.y, z: 0.1, n: 12, speed: 1.8, life: 0.8, size: 0.022, colors: [0x8a4a38, 0xa9998a] });
    }
  },
  ground() {
    const B = Ball, p = B.pos, R = BALL_R;
    let gy = 0.0;
    if (p.z > 0 && p.z < 3.0) gy = 0.16; else if (p.z > 10 && p.z < 13) gy = 0.16;
    if (World.act > 1 && p.z > 7.3 && p.z < 9.7 && p.y > World.E - 1.7 && Math.abs(p.x) < 3.5) gy = World.E - 1.6;
    if (p.y < gy + R) {
      p.y = gy + R;
      if (B.vel.y < 0) { const v = -B.vel.y; B.vel.y = v * 0.58; B.vel.x *= 0.85; B.vel.z *= 0.85; if (v > 1.2) { Sfx.bounce(Math.min(1, v / 7), 'street', p.x); if (v > 3) FX.smoke.emit({ x: p.x, y: gy + 0.03, z: p.z, n: 6, speed: 0.7, grav: 0, drag: 2.5, life: 0.8, size: 0.12, size2: 0.4, colors: [0xa89c8e] }); B.squash('y', Math.min(0.35, v * 0.05)); } }
      if (B.state === 'flying') { B.state = 'out'; }
    }
  },
  roomPhysics() {
    const B = Ball, p = B.pos, R = BALL_R, T = B.T, rm = T.room;
    if (p.z > -0.42) {
      if (p.x < T.x0 + R) { p.x = T.x0 + R; B.vel.x = Math.abs(B.vel.x) * 0.5; }
      if (p.x > T.x1 - R) { p.x = T.x1 - R; B.vel.x = -Math.abs(B.vel.x) * 0.5; }
      if (p.y < T.y0 + R) { p.y = T.y0 + R; if (B.vel.y < 0) B.vel.y = -B.vel.y * 0.4; }
      if (p.y > T.y1 - R) { p.y = T.y1 - R; if (B.vel.y > 0) B.vel.y = -B.vel.y * 0.3; }
      if (B.flags.scored && B.vel.z > 0) B.vel.z = -Math.abs(B.vel.z) * 0.3;
    } else {
      const fy = T.y + rm.floorY + R, bz = rm.back + R, hx = rm.RW / 2 - R;
      if (p.y < fy) { p.y = fy; if (B.vel.y < 0) { const v = -B.vel.y; B.vel.y = v * 0.5; B.vel.x *= 0.85; B.vel.z *= 0.85; if (v > 1.2) Sfx.bounce(Math.min(0.8, v / 7), 'room', p.x); } }
      if (p.z < bz) { p.z = bz; B.vel.z = Math.abs(B.vel.z) * 0.35; Sfx.bounce(0.4, 'room', p.x); }
      if (p.x < T.x - hx) { p.x = T.x - hx; B.vel.x = Math.abs(B.vel.x) * 0.5; }
      if (p.x > T.x + hx) { p.x = T.x + hx; B.vel.x = -Math.abs(B.vel.x) * 0.5; }
    }
    if (!B.flags.scored && p.z < -0.55) this.onScore(T);
  },

  // ------------------------------------------------ scoring
  onScore(T) {
    const B = Ball; B.flags.scored = true;
    this.slow = false;
    this.scores++; this.streak++; Save.data.baskets++;
    this.balls = Math.min(this.maxBalls, this.balls + 1);
    let bonus = 0; const labels = [];
    if (B.flags.messy) { bonus += 100; labels.push(['MESSY SHOT!', ['#ffd0a0', '#c4643a']]); }
    if (B.flags.rim) { bonus += 75; labels.push(['BANK SHOT!', ['#c0f0ff', '#3fa4ff']]); }
    else if (!B.flags.messy && !B.flags.hit) { bonus += 50; labels.push(['SWISH!', ['#fff6a0', '#ffb020']]); }
    if (B.flags.curve) { bonus += 50; labels.push(['CURVEBALL!', ['#e0c0ff', '#9a5aff']]); }
    if (T.golden) labels.push(['CHAOS BONUS!', ['#fff2a0', '#ffc400']]);
    if (T.boss) labels.unshift(['DIRECT HIT!', ['#ffc0c8', '#ff3b5c']]);
    PlayGames.basket(this.streak, B.flags);
    const mult = 1 + 0.5 * Math.min(4, this.streak - 1);
    const pts = Math.round((T.pts + bonus) * mult);
    this.score += pts;
    if (this.endless && this.scores % 4 === 0 && this.balls < this.maxBalls) { this.balls++; labels.push(['+1 BALL!', ['#c9ff8a', '#30b04a']]); }
    const at = V3(T.x, T.y + T.h / 2 + 0.55, 0.7);
    popText('+' + pts, at, { scale: 1.1, colors: ['#ffffff', '#ffd34d'] });
    labels.forEach((l, i) => popText(l[0], V3(T.x, T.y + 0.1 - i * 0.05, 0.9), { scale: 1.0, colors: l[1], delay: 0.18 + i * 0.32, life: 1.1 }));
    if (this.streak === 3) popText('ON FIRE!', V3(T.x, T.y - 0.6, 1.0), { scale: 1.2, colors: ['#ffe080', '#ff3b1c'], delay: 0.5 });
    popText(pick(T.room.quips), V3(T.x + (T.x > 0 ? -1.2 : 1.2), T.y + T.h / 2 + 1.3, 0.4), { bubble: true, size: 50, scale: 0.7, life: 1.8, vy: 0.15, delay: 0.35 });
    // reactions
    const final = T.boss && this.scores >= this.cfg.goal;
    T.room.react(T.golden || T.boss);
    this.roomFX(T);
    T.puff = 1; T.flash = 1;
    FX.smoke.emit({ x: T.x, y: T.y - T.h * 0.3, z: -0.2, n: 8, speed: 0.8, grav: -0.05, drag: 1.4, life: 1.6, size: 0.25, size2: 0.8, dir: V3(0, 0.2, 0.7), spread: 0.8, colors: [0xd8ccb8, 0xc4b8a4] });
    if (T.golden || T.boss || this.streak >= 3) FX.conf.emit({ x: T.x, y: T.y, z: 0.4, n: 30, speed: 4, up: 2, drag: 1.4, grav: 3.5, sway: 5, dir: V3(0, 0.6, 1), spread: 0.9, life: 2.4, size: 0.06, colors: [0xe0b040, 0xc8384a, 0x4a90b0, 0xf0ece4] });
    Sfx.swish(T.x); setTimeout(() => Sfx.ding(Math.min(6, this.streak)), 120);
    if (T.golden || T.boss) setTimeout(() => Sfx.crash(), 200);
    this.shake = Math.max(this.shake, 0.06); Bridge.vibrate(25);
    if (T.boss) UI.bossHP(this.cfg.goal - this.scores);
    if (T.boss && !final && BOSS_QUIPS[this.scores - 1]) {
      const q = BOSS_QUIPS[this.scores - 1];
      setTimeout(() => UI.quip(q[0], q[1], 2.2), 700);
      if (T.shutter) T.shutter.speedUp *= 1.22;
      if (World.cat) World.cat.speed *= 1.2;
    }
    if (final) this.bossDefeated(T);
    Music.intensity = Math.min(1, this.streak / 4);
    UI.updateHUD();
  },
  roomFX(T) {
    const fx = T.room.fx; if (!fx) return;
    const o = fx.at ? fx.at.clone().add(V3(T.x, T.y, 0)) : V3(T.x, T.y - 0.2, -1.4);
    if (fx.kind === 'feathers') FX.conf.emit({ x: o.x, y: o.y, z: o.z, n: 40, speed: 2.5, up: 1, grav: 0.6, drag: 2, sway: 6, life: 2.4, size: 0.07, colors: fx.colors });
    if (fx.kind === 'steam') FX.smoke.emit({ x: o.x, y: o.y, z: o.z, n: 22, speed: 0.6, up: 0.8, grav: -0.6, drag: 0.8, life: 2.2, size: 0.3, size2: 0.95, colors: [0xf4f2ee, 0xe0e0e4] });
    if (fx.kind === 'sparks') FX.glow.emit({ x: T.x, y: T.y - 0.3, z: -2.9, n: 44, speed: 3.4, up: 1, life: 0.8, size: 0.035, size2: 0.012, colors: [0xffd890, 0xffffff, 0xffa040] });
    if (fx.kind === 'paper') FX.conf.emit({ x: o.x, y: o.y, z: o.z, n: 30, speed: 2, up: 1.2, grav: 0.8, drag: 2.5, sway: 5, life: 2, size: 0.08, colors: [0xffffff, 0xf0e8d0] });
    if (fx.kind === 'water') FX.drop.emit({ x: o.x, y: o.y, z: o.z, n: 90, speed: 3, up: 2.5, life: 1.2, size: 0.05, size2: 0.03, colors: [0xe8f4fa, 0xb8d8e4] });
    if (fx.kind === 'gears') FX.bits.emit({ x: T.x, y: T.y + 0.3, z: -2.8, n: 34, speed: 3, up: 2, life: 1.4, size: 0.07, colors: [0xffc400, 0xd0a040, 0xc0c8d0] });
    T.room.fx = null;
  },
  missLabel(txt) { popText(txt, V3(Ball.pos.x, Math.max(Ball.pos.y, World.E + 0.5), Math.min(Ball.pos.z, 4)), { scale: 0.8, colors: ['#ffffff', '#b0a8c0'] }); },
  endShot(scored) {
    const B = Ball;
    if (B.state === 'held') return;
    this.slow = false;
    if (!scored) {
      this.streak = 0; this.misses++; Music.intensity = 0;
      UI.updateHUD();
      if (this.balls <= 0) { B.state = 'held'; B.group.visible = false; this.mode = 'over'; setTimeout(() => this.fail(), 500); return; }
    }
    if (scored && !this.endless && this.scores >= this.cfg.goal) {
      B.state = 'held'; B.group.visible = false;
      if (this.cfg.boss) return; // the boss finale takes over
      this.mode = 'over'; setTimeout(() => this.win(), 300); return;
    }
    if (scored && this.endless) {
      this.endlessN++;
      const keep = { balls: this.balls, score: this.score, scores: this.scores, streak: this.streak, misses: this.misses };
      this.cfg = endlessLevel(this.endlessN);
      World.build(this.cfg); Object.assign(this, keep);
      this.camIntro = 0.5;
    }
    World.resetShot();
    B.reset();
    UI.updateHUD();
    this.lock = 0.2;
  },
  win() {
    const c = this.cfg;
    const stars = this.misses === 0 ? 3 : this.misses <= 2 ? 2 : 1;
    const d = Save.data;
    d.stars[c.id] = Math.max(d.stars[c.id] || 0, stars);
    const best = d.best[c.id] || 0; const nb = this.score > best;
    if (nb) d.best[c.id] = this.score;
    d.unlocked = Math.max(d.unlocked, Math.min(12, c.id + 1));
    Save.save(); PlayGames.progress();
    Sfx.fanfare(false); Sfx.cheer();
    this.celebrate();
    UI.result(true, { stars, score: this.score, best: Math.max(best, this.score), newBest: nb && best > 0 });
  },
  fail() {
    Sfx.fail();
    if (this.endless) {
      const d = Save.data, nb = this.score > d.endlessBest;
      if (nb) d.endlessBest = this.score;
      if (this.score >= 3000) d.skins.clock = true;
      Save.save(); PlayGames.score(this.score); PlayGames.progress();
      UI.endlessOver({ score: this.score, best: d.endlessBest, newBest: nb, baskets: this.scores });
    } else UI.result(false, { score: this.score });
  },
  continueRun() {
    this.balls = 3; this.usedContinue = true; this.mode = 'play'; World.resetShot(); Ball.reset(); UI.updateHUD(); this.lock = 0.3;
  },
  celebrate() {
    const T = World.targets[0];
    for (let i = 0; i < 4; i++) setTimeout(() => FX.conf.emit({ x: rand(-2, 2), y: World.E + rand(1, 3), z: rand(1, 4), n: 40, speed: 5, up: 3, life: 3, size: 0.065, drag: 1.2, grav: 3, sway: 6, colors: [0xe0b040, 0xc8384a, 0x4a90b0, 0x6a9a58, 0xf0ece4] }), i * 250);
  },

  // ------------------------------------------------ boss defeat → finale
  bossDefeated(T) {
    this.mode = 'over';
    const d = Save.data; d.stars[12] = Math.max(d.stars[12] || 0, this.misses === 0 ? 3 : this.misses <= 2 ? 2 : 1);
    if (this.score > (d.best[12] || 0)) d.best[12] = this.score;
    d.beat = true; d.skins.gold = true; Save.save(); PlayGames.progress();
    setTimeout(() => {
      if (World.transom) { World.transom.visible = false; const tp = V3(T.x, T.y1 + 0.75, 0.2); Debris.glass(tp.x, tp.y, tp.z, 34, T.w * 0.5); FX.bits.emit({ x: tp.x, y: tp.y, z: tp.z, n: 60, speed: 5, up: 2, dir: V3(0, 0.2, 1), spread: 1, life: 1.6, size: 0.03, colors: [0xe8f4fa, 0xffffff], floor: 0.2 }); }
      if (T.shutter) { T.shutter.cmax = 0; }
      Sfx.shatter(2); this.freeze = 0.12; this.shake = 0.3; Bridge.vibrate(80);
      const fl = $('flash'); fl.style.opacity = 0.9; setTimeout(() => fl.style.opacity = 0, 120);
      popText('VAULT BUSTED!', V3(T.x, T.y + 1.6, 1.2), { scale: 0.95, life: 2.2, colors: ['#fff2a0', '#ffc400'] });
      // the golden hoops fly out of the penthouse!
      (T.room.hoops || []).forEach((h, i) => {
        const wp = new THREE.Vector3(); h.getWorldPosition(wp);
        h.parent.remove(h); scene.add(h); h.position.copy(wp); h.scale.setScalar(0.8);
        this.flyHoops.push({ h, v: V3((i - 1) * 1.6, 4.5 + i * 0.4, 6 + i * 0.5), w: rand(2, 4), t: 0 });
      });
      if (World.cat) { World.cat.swat = 0.6; Sfx.meow(true); }
    }, 900);
    setTimeout(() => { Sfx.fanfare(true); Sfx.cheer(); this.celebrate(); }, 1500);
    setTimeout(() => UI.dialog(FINALE, () => UI.finale()), 3600);
  },
  updateFlyHoops(dt) {
    for (let i = this.flyHoops.length - 1; i >= 0; i--) {
      const f = this.flyHoops[i]; f.t += dt;
      f.v.y -= 5 * dt; f.h.position.addScaledVector(f.v, dt); f.h.rotation.y += f.w * dt; f.h.rotation.x += dt;
      if (Math.random() < 0.6) FX.glow.emit({ x: f.h.position.x, y: f.h.position.y, z: f.h.position.z, n: 1, speed: 0.3, grav: 0, life: 0.6, size: 0.25, colors: [0xffe080] });
      if (f.t > 3.5) { scene.remove(f.h); this.flyHoops.splice(i, 1); }
    }
  },

  // ------------------------------------------------ camera
  camera(dt, t) {
    const E = World.E;
    const basePos = V3(0, E + 0.3, 9.8), look = V3(0, E + 1.6, 0);
    if (this.mode === 'menu' || this.mode === 'finale') {
      const a = t * 0.12;
      basePos.set(Math.sin(a) * 1.6, E + 0.8 + Math.sin(a * 0.7) * 0.4, 11.5 + Math.cos(a) * 0.6);
      look.set(Math.sin(a) * 0.4, E + 2.6, 0);
    }
    if (this.camIntro > 0) {
      this.camIntro = Math.max(0, this.camIntro - dt / 1.3);
      const k = smooth(this.camIntro);
      basePos.add(V3(k * 1.5, -k * Math.min(3.2, E - 0.8), k * 3.5)); look.y -= k * 1.4;
    }
    const target = this.slow ? 1 : 0;
    this.slowAmt = lerp(this.slowAmt, target, 1 - Math.exp(-dt * 6));
    const z = this.slowAmt;
    if (z > 0.01) {
      const bp = Ball.pos;
      basePos.lerp(V3(bp.x * 0.6, bp.y + 0.4, bp.z + 4.2), 0.42 * z);
      look.lerp(bp, 0.6 * z);
    }
    camera.fov = 56 - 13 * z; camera.updateProjectionMatrix();
    if (this.shake > 0.001) {
      basePos.x += (Math.random() - 0.5) * this.shake; basePos.y += (Math.random() - 0.5) * this.shake;
      this.shake *= Math.exp(-dt * 9);
    }
    camera.position.copy(basePos); camera.lookAt(look);
  },

  frame(rdt, rt) {
    if (this.lock > 0) this.lock -= rdt;
    const paused = this.mode === 'paused';
    let dt = 0;
    if (!paused) {
      if (this.freeze > 0) { this.freeze -= rdt; dt = 0; }
      else {
        this.timeScale = lerp(this.timeScale, this.slow ? 0.25 : 1, 1 - Math.exp(-rdt * 10));
        dt = rdt * this.timeScale;
      }
    }
    this.worldT += dt;
    if (dt > 0) {
      World.update(dt, this.worldT);
      if (this.mode === 'play' || this.mode === 'over') this.physics(dt);
      for (const k in FX) FX[k].update(dt);
      this.updateFlyHoops(dt); Debris.update(dt);
      // motion trail
      if (Ball.state === 'flying' || Ball.state === 'out') {
        const sp = Ball.vel.length(), fire = this.streak >= 3 || Ball.skin.fire;
        if (sp > 6.5 || fire) {
          const cols = fire ? [0xffd040, 0xff7a1c, 0xff3b1c] : Ball.skin.glow ? [Ball.skin.glow] : [0x4a4438];
          FX.glow.emit({ x: Ball.pos.x, y: Ball.pos.y, z: Ball.pos.z, n: fire ? 2 : 1, speed: fire ? 0.6 : 0.05, up: fire ? 0.8 : 0, grav: 0, life: fire ? 0.35 : 0.14, size: BALL_R * (fire ? 2.2 : 0.9), size2: 0.02, colors: cols });
        }
      }
      if (Ball.skin.disco && Ball.state !== 'held' && Math.random() < 0.3) FX.glow.emit({ x: Ball.pos.x, y: Ball.pos.y, z: Ball.pos.z, n: 1, speed: 1.5, grav: 0, life: 0.4, size: 0.1, colors: [0xff5e9e, 0x3fe0ff, 0xffd34d] });
    }
    Ball.visuals(dt || (paused ? 0 : rdt * 0.2), this.worldT);
    updatePopups(paused ? 0 : rdt);
    sky.material.uniforms.time.value = rt;
    this.camera(rdt, rt);
    UI.windHUD();
  }
};

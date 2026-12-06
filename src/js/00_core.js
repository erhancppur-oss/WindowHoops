'use strict';
// =====================================================================
//  WINDOW HOOPS: THE VANCE REBELLION  —  core utilities, save, bridge, audio
// =====================================================================
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const smooth = t => t * t * (3 - 2 * t);
const $ = id => document.getElementById(id);
const V3 = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0);

// ---------------------------------------------------------------- save
const Save = {
  key: 'windowhoops_save_v1',
  data: null,
  defaults() {
    return { unlocked: 1, stars: {}, best: {}, endlessBest: 0, skin: 'classic', skins: { classic: true },
      sound: true, music: true, vibe: true, introSeen: false, beat: false, seen: {}, shots: 0, baskets: 0 };
  },
  load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(this.key) || 'null'); } catch (e) { d = null; }
    this.data = Object.assign(this.defaults(), d || {});
  },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (e) {} },
  totalStars() { let s = 0; for (const k in this.data.stars) s += this.data.stars[k]; return s; }
};
Save.load();

// ---------------------------------------------------------------- native bridge (Android wrapper)
const Bridge = {
  get has() { return !!window.Android; },
  call(fn, ...a) { try { if (window.Android && typeof window.Android[fn] === 'function') return window.Android[fn](...a); } catch (e) {} return undefined; },
  banner(on) { this.call('setBanner', !!on); document.documentElement.style.setProperty('--pb', on && this.has ? '64px' : '0px'); },
  vibrate(ms) { if (!Save.data.vibe) return; if (this.has) this.call('vibrate', ms | 0); else if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} } },
  rewardedReady() { return this.has ? !!this.call('rewardedReady') : false; },
  showRewarded(cb) { if (!this.has) { cb(false); return; } this._rcb = cb; this.call('showRewarded'); },
  levelEnd(level, cb) {
    if (!this.has) { cb(); return; }
    this._lcb = cb; clearTimeout(this._lt);
    this._lt = setTimeout(() => this._done(), 25000);
    this.call('levelEnd', level | 0);
  },
  _done() { clearTimeout(this._lt); const c = this._lcb; this._lcb = null; if (c) c(); },
  privacyRequired() { return this.has ? !!this.call('privacyRequired') : false; },
  showPrivacy() { this.call('showPrivacy'); }
};
window.__onReward = ok => { const c = Bridge._rcb; Bridge._rcb = null; if (c) c(!!ok); };
window.__onLevelEndDone = () => Bridge._done();

// ---------------------------------------------------------------- audio (Web Audio synthesizer)
const Sfx = {
  ctx: null, out: null, sfx: null, mus: null, noise: null, loops: {},
  init() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -12; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
    comp.connect(c.destination);
    this.out = c.createGain(); this.out.gain.value = 0.9; this.out.connect(comp);
    this.sfx = c.createGain(); this.sfx.connect(this.out);
    this.mus = c.createGain(); this.mus.connect(this.out);
    const len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = b;
    this.apply();
    Music.start();
  },
  apply() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfx.gain.setTargetAtTime(Save.data.sound ? 1 : 0, t, 0.02);
    this.mus.gain.setTargetAtTime(Save.data.music ? 0.3 : 0, t, 0.08);
  },
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); },
  resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume(); },
  get ok() { return !!(this.ctx && Save.data.sound && this.ctx.state === 'running'); },
  T(delay) { return this.ctx.currentTime + (delay || 0); },
  env(g, t, a, d, v) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  },
  // raw oscillator voice at absolute time t
  osc(t, o) {
    const c = this.ctx, os = c.createOscillator();
    os.type = o.type || 'sine';
    os.frequency.setValueAtTime(o.f, t);
    if (o.f2) os.frequency.exponentialRampToValueAtTime(o.f2, t + (o.slide || o.dur));
    if (o.detune) os.detune.value = o.detune;
    const g = c.createGain(); this.env(g, t, o.a || 0.004, o.dur, o.vol || 0.3);
    let n = os;
    if (o.lp || o.bp || o.hp) {
      const f = c.createBiquadFilter();
      f.type = o.lp ? 'lowpass' : o.bp ? 'bandpass' : 'highpass';
      f.frequency.setValueAtTime(o.lp || o.bp || o.hp, t);
      if (o.lp2) f.frequency.exponentialRampToValueAtTime(o.lp2, t + o.dur);
      f.Q.value = o.q || 1;
      n.connect(f); n = f;
    }
    n.connect(g); g.connect(o.dest || this.sfx);
    os.start(t); os.stop(t + (o.a || 0.004) + o.dur + 0.05);
    return os;
  },
  nz(t, o) {
    const c = this.ctx, s = c.createBufferSource();
    s.buffer = this.noise; s.playbackRate.value = o.rate || 1;
    const f = c.createBiquadFilter(); f.type = o.type || 'lowpass';
    f.frequency.setValueAtTime(o.f || 1000, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + o.dur);
    f.Q.value = o.q || 0.8;
    const g = c.createGain(); this.env(g, t, o.a || 0.002, o.dur, o.vol || 0.3);
    s.connect(f); f.connect(g); g.connect(o.dest || this.sfx);
    s.start(t, Math.random() * 1.5); s.stop(t + (o.a || 0.002) + o.dur + 0.05);
  },
  tone(o) { if (this.ok) this.osc(this.T(o.delay), o); },
  hiss(o) { if (this.ok) this.nz(this.T(o.delay), o); },

  // ---- game sounds ----
  bounce(i = 1) {
    if (!this.ok) return; const t = this.T();
    this.osc(t, { f: 160, f2: 55, dur: 0.14, vol: 0.55 * i });
    this.osc(t, { type: 'triangle', f: 320, f2: 120, dur: 0.06, vol: 0.18 * i });
    this.nz(t, { f: 1400, dur: 0.04, vol: 0.25 * i });
  },
  whoosh(p = 1) { if (!this.ok) return; this.nz(this.T(), { type: 'bandpass', f: 300, f2: 1600 + 900 * p, q: 1.2, dur: 0.32, vol: 0.18 + 0.12 * p, a: 0.06 }); },
  thud() {
    if (!this.ok) return; const t = this.T();
    this.osc(t, { f: 110, f2: 38, dur: 0.22, vol: 0.7 });
    this.nz(t, { f: 500, f2: 120, dur: 0.18, vol: 0.55 });
  },
  clang() {
    if (!this.ok) return; const t = this.T();
    [523, 1347, 2149, 3271].forEach((f, i) => this.osc(t, { type: 'sine', f, dur: 0.7 - i * 0.12, vol: 0.16 - i * 0.025 }));
    this.nz(t, { type: 'highpass', f: 3000, dur: 0.05, vol: 0.2 });
  },
  wood() {
    if (!this.ok) return; const t = this.T();
    this.osc(t, { type: 'triangle', f: 210, f2: 120, dur: 0.14, vol: 0.5 });
    this.nz(t, { type: 'bandpass', f: 900, q: 2, dur: 0.1, vol: 0.45 });
  },
  shatter(bright = 1) {
    if (!this.ok) return; const t = this.T();
    this.osc(t, { f: 180, f2: 60, dur: 0.15, vol: 0.4 });
    this.nz(t, { type: 'highpass', f: 1800 * bright, dur: 0.35, vol: 0.45 });
    for (let i = 0; i < 7; i++) this.nz(t + 0.03 + Math.random() * 0.25, { type: 'bandpass', f: (2500 + Math.random() * 4000) * bright, q: 6, dur: 0.06, vol: 0.25 });
    if (bright > 1) for (let i = 0; i < 6; i++) this.osc(t + Math.random() * 0.4, { f: 3000 + Math.random() * 3000, dur: 0.12, vol: 0.06 });
  },
  meow(angry) {
    if (!this.ok) return; const c = this.ctx, t = this.T();
    const o = c.createOscillator(); o.type = 'sawtooth';
    const b = angry ? 1.3 : 1;
    o.frequency.setValueAtTime(480 * b, t); o.frequency.linearRampToValueAtTime(840 * b, t + 0.14); o.frequency.linearRampToValueAtTime(560 * b, t + 0.5);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3;
    f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(2300, t + 0.14); f.frequency.linearRampToValueAtTime(1000, t + 0.5);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.55, t + 0.05);
    g.gain.setValueAtTime(0.5, t + 0.32); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.58);
    o.connect(f); f.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.62);
    if (angry) this.nz(t + 0.5, { type: 'highpass', f: 3500, dur: 0.35, vol: 0.25, a: 0.05 });
  },
  creak() {
    if (!this.ok) return; const c = this.ctx, t = this.T();
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t);
    const lfo = c.createOscillator(); lfo.frequency.value = 23; const lg = c.createGain(); lg.gain.value = 25; lfo.connect(lg); lg.connect(o.frequency);
    o.frequency.linearRampToValueAtTime(95, t + 0.5);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 7;
    const g = c.createGain(); this.env(g, t, 0.05, 0.5, 0.22);
    o.connect(f); f.connect(g); g.connect(this.sfx); o.start(t); lfo.start(t); o.stop(t + 0.6); lfo.stop(t + 0.6);
  },
  crash() {
    if (!this.ok) return; const t = this.T();
    for (let i = 0; i < 6; i++) {
      const d = i * 0.09 + Math.random() * 0.05;
      if (Math.random() < 0.5) [700, 1900, 2600].forEach(f => this.osc(t + d, { f: f * rand(0.8, 1.3), dur: 0.25, vol: 0.07 }));
      else this.nz(t + d, { f: rand(400, 1600), dur: 0.12, vol: 0.35 });
    }
  },
  swish() { if (!this.ok) return; this.nz(this.T(), { type: 'bandpass', f: 4200, f2: 1400, q: 1.5, dur: 0.3, vol: 0.3, a: 0.03 }); },
  splash() {
    if (!this.ok) return; const t = this.T();
    this.nz(t, { type: 'lowpass', f: 2500, f2: 300, dur: 0.4, vol: 0.4 });
    for (let i = 0; i < 5; i++) this.osc(t + Math.random() * 0.2, { f: rand(600, 1400), f2: rand(1500, 2400), dur: 0.06, vol: 0.08 });
  },
  fwump() { if (!this.ok) return; const t = this.T(); this.nz(t, { f: 700, f2: 200, dur: 0.2, vol: 0.5 }); this.osc(t, { f: 90, f2: 60, dur: 0.12, vol: 0.3 }); },
  chirp() { if (!this.ok) return; const t = this.T(); for (let i = 0; i < 5; i++) this.osc(t + i * 0.08, { type: 'square', f: rand(1800, 2600), f2: rand(2600, 3600), dur: 0.05, vol: 0.06, lp: 4000 }); },
  cuckoo() { if (!this.ok) return; const t = this.T(); [0, 0.35].forEach(d => { this.osc(t + d, { f: 880, dur: 0.16, vol: 0.2 }); this.osc(t + d + 0.17, { f: 698, dur: 0.22, vol: 0.2 }); }); },
  tvStatic() { if (!this.ok) return; this.nz(this.T(), { type: 'bandpass', f: 2500, q: 0.4, dur: 1.2, vol: 0.2, a: 0.02 }); },
  ding(p = 0) { if (!this.ok) return; const t = this.T(), m = Math.pow(1.122, p); this.osc(t, { f: 988 * m, dur: 0.25, vol: 0.18 }); this.osc(t + 0.08, { f: 1319 * m, dur: 0.35, vol: 0.18 }); },
  click() { if (!this.ok) return; this.osc(this.T(), { type: 'triangle', f: 620, f2: 940, dur: 0.06, vol: 0.2 }); },
  zap() { if (!this.ok) return; this.osc(this.T(), { type: 'square', f: 200, f2: 1200, dur: 0.18, vol: 0.12, lp: 3000 }); },
  blip(p) { if (!this.ok) return; this.osc(this.T(), { type: 'square', f: p * rand(0.92, 1.12), dur: 0.045, vol: 0.06, lp: 2200 }); },
  grumble() {
    if (!this.ok) return; const t = this.T();
    for (let i = 0; i < 6; i++) this.osc(t + i * 0.07, { type: 'sawtooth', f: rand(90, 150), dur: 0.08, vol: 0.12, lp: 900 });
  },
  cheer() {
    if (!this.ok) return; const t = this.T();
    this.nz(t, { type: 'bandpass', f: 1200, q: 0.7, dur: 1.4, vol: 0.22, a: 0.15 });
    for (let i = 0; i < 8; i++) this.osc(t + Math.random() * 0.8, { type: 'sawtooth', f: rand(350, 700), f2: rand(700, 1000), dur: 0.2, vol: 0.03, lp: 1800 });
  },
  brass(t, f, dur, vol) {
    const c = this.ctx;
    [0, 7].forEach(dt => {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt;
      const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = 2;
      fl.frequency.setValueAtTime(300, t); fl.frequency.linearRampToValueAtTime(2600, t + 0.05); fl.frequency.exponentialRampToValueAtTime(900, t + dur);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.03);
      g.gain.setValueAtTime(vol * 0.8, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(fl); fl.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + dur + 0.05);
    });
  },
  fanfare(big) {
    if (!this.ok) return; const t = this.T();
    const seq = [[523, 0, 0.14], [659, 0.13, 0.14], [784, 0.26, 0.14], [1047, 0.39, 0.5]];
    seq.forEach(([f, d, l]) => this.brass(t + d, f, l, 0.12));
    [523, 659, 784, 1047].forEach(f => this.brass(t + 0.62, f, big ? 1.4 : 0.9, 0.08));
    this.nz(t + 0.62, { type: 'highpass', f: 6000, dur: 0.6, vol: 0.12 });
    if (big) [[784, 1.5], [880, 1.65], [1047, 1.8]].forEach(([f, d]) => this.brass(t + d, f, 0.5, 0.11));
  },
  fail() {
    if (!this.ok) return; const t = this.T();
    [[392, 370, 0], [370, 349, 0.32], [349, 262, 0.64]].forEach(([a, b, d]) => this.osc(t + d, { type: 'sawtooth', f: a, f2: b, dur: d > 0.5 ? 0.8 : 0.28, vol: 0.13, lp: 1200 }));
  },
  // looping fan whirr (level 11)
  loop(name, on) {
    if (!this.ctx) return;
    const L = this.loops[name];
    if (!on) { if (L) { try { L.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1); const s = L.s; setTimeout(() => { try { s.stop(); } catch (e) {} }, 500); } catch (e) {} delete this.loops[name]; } return; }
    if (L) return;
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 260; f.Q.value = 1.4;
    const g = c.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(0.16, c.currentTime, 0.3);
    const lfo = c.createOscillator(); lfo.frequency.value = 9; const lg = c.createGain(); lg.gain.value = 0.05; lfo.connect(lg); lg.connect(g.gain);
    s.connect(f); f.connect(g); g.connect(this.sfx); s.start(); lfo.start();
    this.loops[name] = { s, g, lfo };
  }
};

// ---------------------------------------------------------------- procedural lo-fi streetball music
const Music = {
  timer: null, next: 0, step: 0, bpm: 92, night: false, intensity: 0,
  start() {
    if (this.timer || !Sfx.ctx) return;
    this.next = Sfx.ctx.currentTime + 0.2;
    this.timer = setInterval(() => this.tick(), 40);
  },
  tick() {
    const c = Sfx.ctx; if (!c || c.state !== 'running') return;
    const spb = 60 / this.bpm / 4;
    if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.2) { if (Save.data.music) this.play(this.step, this.next, spb); this.step = (this.step + 1) % 64; this.next += spb; }
  },
  play(s, t, spb) {
    const D = [[48, [60, 64, 67, 71]], [45, [57, 60, 64, 67]], [50, [62, 65, 69, 72]], [43, [55, 59, 62, 65]]];
    const N = [[45, [57, 60, 64, 67]], [41, [53, 57, 60, 64]], [48, [55, 60, 64, 67]], [40, [56, 59, 62, 64]]];
    const prog = this.night ? N : D;
    const bar = (s >> 4) & 3, st = s & 15, [root, chord] = prog[bar];
    const mf = m => 440 * Math.pow(2, (m - 69) / 12), M = Sfx.mus;
    const swing = (st & 1) ? spb * 0.18 : 0; t += swing;
    // kick
    if (st === 0 || st === 7 || st === 10) { Sfx.osc(t, { f: 120, f2: 42, dur: 0.22, vol: 0.55, dest: M }); }
    // snare
    if (st === 4 || st === 12) { Sfx.nz(t, { type: 'bandpass', f: 1900, q: 0.8, dur: 0.16, vol: 0.32, dest: M }); Sfx.osc(t, { type: 'triangle', f: 210, f2: 160, dur: 0.07, vol: 0.12, dest: M }); }
    // hats
    if (st % 2 === 0 || this.intensity > 0.5) Sfx.nz(t, { type: 'highpass', f: 7000, dur: 0.035, vol: st % 4 === 2 ? 0.11 : 0.06, dest: M });
    // bass
    const bpat = { 0: 0, 3: 0, 6: 7, 8: 0, 11: 10, 14: 7 };
    if (bpat[st] !== undefined) Sfx.osc(t, { type: 'triangle', f: mf(root - 12 + bpat[st]), dur: spb * 2.2, vol: 0.32, lp: 600, dest: M });
    // keys (rhodes-ish stabs)
    if (st === 2 || st === 10 || (st === 13 && bar === 3)) chord.forEach((m, i) => Sfx.osc(t + i * 0.012, { type: 'sine', f: mf(m), dur: spb * 3.2, vol: 0.06, dest: M }));
    // little lead every other bar
    if (bar % 2 === 1 && (st === 6 || st === 9 || st === 14)) Sfx.osc(t, { type: 'square', f: mf(chord[(st >> 2) % 4] + 12), dur: spb * 1.4, vol: 0.025, lp: 1800, dest: M });
  }
};

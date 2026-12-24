// =====================================================================
//  Audio: every sound is physically modelled on the device (resonating
//  bodies, glass and pottery grains, vocal formants) and played through
//  a street reverb. Buffers are rendered once and then reused.
// =====================================================================
const Dsp = {
  sr: 44100,
  buf(sec) { return new Float32Array(Math.ceil(sec * this.sr)); },
  // struck body: modes = [freq, decay seconds, level], optional pitch drop in the first milliseconds
  modes(out, at, modes, vol = 1, drop = 0) {
    const sr = this.sr, s0 = (at * sr) | 0;
    for (const [f, dec, a] of modes) {
      if (f > sr * 0.45) continue;
      const n = Math.min(out.length - s0, (dec * 5 * sr) | 0), k = Math.exp(-1 / (dec * sr)); let e = a * vol, ph = 0;
      for (let i = 0; i < n; i++) { ph += TAU * f * (1 + drop * Math.exp(-i / (0.012 * sr))) / sr; out[s0 + i] += Math.sin(ph) * e * Math.min(1, i / 12); e *= k; }
    }
    return out;
  },
  // noise burst with its own envelope and band (lo..hi one-pole pair)
  noise(out, at, dur, vol, lo, hi, att = 0.001, curve = 5) {
    const sr = this.sr, s0 = (at * sr) | 0, n = Math.min(out.length - s0, (dur * sr) | 0), a = 1 - Math.exp(-TAU * hi / sr), b = 1 - Math.exp(-TAU * lo / sr); let l = 0, l2 = 0, h = 0;
    for (let i = 0; i < n; i++) { l += (Math.random() * 2 - 1 - l) * a; l2 += (l - l2) * a; h += (l2 - h) * b; const t = i / n; out[s0 + i] += (l2 - h) * vol * Math.min(1, i / (att * sr)) * Math.exp(-t * curve) * (1 - t); }
    return out;
  },
  // resonant filter over a whole buffer; f may be a function of time
  bp(x, f, q, gain = 1) {
    const sr = this.sr, y = new Float32Array(x.length); let l = 0, b = 0; const fn = typeof f === 'function';
    let c = fn ? 0 : 2 * Math.sin(Math.PI * Math.min(f, sr / 7) / sr);
    for (let i = 0; i < x.length; i++) { if (fn && !(i & 31)) c = 2 * Math.sin(Math.PI * Math.min(f(i / sr), sr / 7) / sr); const h = x[i] - l - b / q; b += c * h; l += c * b; y[i] = b * gain; }
    return y;
  },
  mix(out, x, vol = 1, at = 0) { const o = (at * this.sr) | 0; for (let i = 0; i < x.length && i + o < out.length; i++) out[i + o] += x[i] * vol; return out; },
  norm(x, peak = 0.9) { let m = 1e-6; for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > m) m = v; } const g = peak / m; for (let i = 0; i < x.length; i++) x[i] *= g; const f = Math.min(x.length, 400); for (let i = 0; i < f; i++) x[x.length - 1 - i] *= i / f; return x; },
  // voiced source (glottal pulses with jitter) through moving formants
  voice(sec, pitch, formants, amp, breath = 0.04) {
    const n = this.buf(sec), sr = this.sr; let ph = 0, jit = 0;
    for (let i = 0; i < n.length; i++) { const t = i / sr; if (!(i & 127)) jit = jit * 0.8 + (Math.random() - 0.5) * 0.012; ph += pitch(t) * (1 + jit) / sr; ph -= Math.floor(ph); const g = ph < 0.6 ? Math.sin(Math.PI * ph / 0.6) : 0; n[i] = ((g * g - 0.3) + (Math.random() * 2 - 1) * breath * (0.4 + g)) * amp(t); }
    const d = new Float32Array(n.length); for (let i = 1; i < n.length; i++) d[i] = n[i] - n[i - 1] * 0.94;
    const o = this.buf(sec); formants.forEach(([f, q, a]) => this.mix(o, this.bp(d, f, q), a)); return o;
  }
};
const seg = (pts) => t => { for (let i = 1; i < pts.length; i++) if (t < pts[i][0]) { const a = pts[i - 1], b = pts[i]; return lerp(a[1], b[1], smooth(clamp((t - a[0]) / (b[0] - a[0]), 0, 1))); } return pts[pts.length - 1][1]; };
// random grains: many tiny struck fragments
function grains(out, n, t0, spread, f0, f1, d0, d1, vol) {
  for (let i = 0; i < n; i++) { const t = t0 + Math.pow(Math.random(), 1.8) * spread, f = f0 * Math.pow(f1 / f0, Math.random()), v = vol * Math.pow(Math.random(), 1.5) * (1 - 0.6 * (t - t0) / spread), d = d0 + Math.random() * (d1 - d0); Dsp.modes(out, t, [[f, d, 1], [f * 1.52, d * 0.7, 0.55], [f * 2.31, d * 0.45, 0.35]], v); }
}
const D = Dsp;
// name: [variations, render(i), reverb send]
const SOUNDS = {
  // leather ball: low skin thump + the hollow ring of the air inside (about 940 Hz for this size)
  bounce: [4, i => { const o = D.buf(0.34), k = 1 + (i - 1.5) * 0.025; D.modes(o, 0, [[84 * k, 0.045, 0.62], [176 * k, 0.04, 0.7], [326 * k, 0.034, 0.62], [510 * k, 0.026, 0.4]], 1, 0.4); D.modes(o, 0.001, [[938 * k, 0.046, 0.52], [1395 * k, 0.026, 0.24], [1880 * k, 0.016, 0.12]]); D.noise(o, 0, 0.022, 1.5, 300, 3600); D.noise(o, 0.004, 0.09, 0.3, 700, 5200, 0.002, 6); return D.norm(o); }, 0.22],
  floor: [3, i => { const o = D.buf(0.4), k = 1 + (i - 1) * 0.03; D.modes(o, 0, [[80 * k, 0.06, 0.6], [138 * k, 0.06, 0.7], [224 * k, 0.05, 0.7], [402 * k, 0.034, 0.5], [660 * k, 0.02, 0.25]], 1, 0.3); D.modes(o, 0.001, [[930 * k, 0.03, 0.22]]); D.noise(o, 0, 0.03, 0.8, 120, 1400); return D.norm(o, 0.8); }, 0.1],
  brick: [4, i => { const o = D.buf(0.5), k = 1 + (i - 1.5) * 0.03; D.modes(o, 0, [[76 * k, 0.05, 0.65], [152 * k, 0.045, 0.75], [292 * k, 0.034, 0.65], [470 * k, 0.022, 0.4]], 1, 0.5); D.modes(o, 0.001, [[915 * k, 0.034, 0.34], [1360 * k, 0.02, 0.16]]); D.noise(o, 0, 0.03, 2.0, 180, 2600); D.noise(o, 0.01, 0.24, 0.28, 1500, 7000, 0.004, 5); grains(o, 14, 0.05, 0.35, 1400, 4200, 0.002, 0.006, 0.14); return D.norm(o); }, 0.38],
  stone: [3, i => { const o = D.buf(0.3), k = 1 + (i - 1) * 0.05; D.modes(o, 0, [[96 * k, 0.04, 0.6], [236 * k, 0.034, 0.7], [610 * k, 0.022, 0.5]], 1, 0.4); D.modes(o, 0.001, [[945 * k, 0.04, 0.4]]); D.noise(o, 0, 0.018, 1.7, 500, 5200); return D.norm(o, 0.85); }, 0.3],
  frame: [3, i => { const o = D.buf(0.45), k = 1 + (i - 1) * 0.04; D.modes(o, 0, [[182 * k, 0.05, 1], [331 * k, 0.045, 0.7], [547 * k, 0.03, 0.5], [890 * k, 0.018, 0.3]], 1, 0.12); D.modes(o, 0.006, [[1730, 0.03, 0.08], [2480, 0.05, 0.07], [3910, 0.035, 0.05]]); D.noise(o, 0, 0.015, 1.4, 400, 4500); D.noise(o, 0.03, 0.05, 0.25, 900, 5000); return D.norm(o); }, 0.3],
  shutter: [3, i => { const o = D.buf(0.6), k = 1 + (i - 1) * 0.05; for (const [t, v] of [[0, 1], [0.052, 0.45], [0.094, 0.22]]) { D.modes(o, t, [[148 * k, 0.05, 1], [262 * k, 0.05, 0.75], [415 * k, 0.035, 0.6], [705 * k, 0.022, 0.4], [1180 * k, 0.014, 0.25]], v); D.noise(o, t, 0.02, 1.6 * v, 300, 3800); } return D.norm(o); }, 0.35],
  steel: [3, i => { const o = D.buf(1.4), k = 1 + (i - 1) * 0.04; D.modes(o, 0, [[118 * k, 0.12, 1], [197 * k, 0.2, 0.7], [312.7 * k, 0.26, 0.5], [487 * k, 0.24, 0.42], [731 * k, 0.2, 0.34], [1093 * k, 0.16, 0.24], [1688 * k, 0.12, 0.16], [2541 * k, 0.08, 0.1]]); D.noise(o, 0, 0.05, 1.3, 300, 6000); D.noise(o, 0.02, 0.4, 0.2, 1200, 5000, 0.01, 6); return D.norm(o); }, 0.4],
  metal: [3, i => { const o = D.buf(1.3), k = [1, 1.19, 0.86][i]; D.modes(o, 0, [[412 * k, 0.24, 0.8], [418 * k, 0.22, 0.5], [1093 * k, 0.2, 0.7], [1104 * k, 0.17, 0.4], [2037 * k, 0.13, 0.5], [3171 * k, 0.09, 0.34], [4489 * k, 0.06, 0.2]]); D.modes(o, 0, [[150, 0.03, 0.6]]); D.noise(o, 0, 0.012, 1.3, 1200, 9000); return D.norm(o); }, 0.3],
  pots: [2, () => { const o = D.buf(2.2); let t = 0; for (let n = 0; n < 15; n++) { const k = 0.7 + Math.random() * 1.1, v = (0.45 + Math.random() * 0.55) * Math.exp(-t * 1.1); D.modes(o, t, [[388 * k, 0.12, 0.8], [1021 * k, 0.13, 0.7], [1034 * k, 0.1, 0.4], [1932 * k, 0.09, 0.5], [3040 * k, 0.06, 0.35], [4310 * k, 0.035, 0.2]], v); D.modes(o, t, [[130 + 60 * k, 0.03, 0.5]], v); D.noise(o, t, 0.012, 1.2 * v, 900, 8000); t += 0.03 + Math.random() * 0.2; } let g = 0.05; for (let n = 0; n < 16; n++) { D.modes(o, 1.35 + n * g - n * n * 0.0011, [[1210, 0.03, 0.3], [2290, 0.025, 0.2]], 0.4 * (1 - n / 17)); } return D.norm(o); }, 0.2],
  things: [2, () => { const o = D.buf(1.3); for (let n = 0; n < 9; n++) { const t = n * 0.085 + Math.random() * 0.06, k = 0.7 + Math.random() * 0.8, v = Math.exp(-t) * (0.4 + Math.random() * 0.6); D.modes(o, t, [[96 * k, 0.05, 1], [205 * k, 0.04, 0.7], [430 * k, 0.025, 0.4], [820 * k, 0.012, 0.25]], v); D.noise(o, t, 0.03, 1.1 * v, 200, 3000); D.noise(o, t + 0.01, 0.08, 0.3 * v, 1500, 7000, 0.01, 4); } return D.norm(o); }, 0.18],
  pottery: [3, () => { const o = D.buf(1.1); D.modes(o, 0, [[190, 0.03, 0.8], [640, 0.03, 0.6], [1180, 0.025, 0.5]]); D.noise(o, 0, 0.05, 2.1, 500, 6500); D.noise(o, 0.01, 0.3, 0.55, 300, 2600, 0.01, 5); grains(o, 70, 0.01, 0.65, 900, 4200, 0.004, 0.022, 0.42); return D.norm(o); }, 0.3],
  glass: [2, () => { const o = D.buf(2.0); D.modes(o, 0, [[230, 0.03, 0.8], [1450, 0.04, 0.4]]); D.noise(o, 0, 0.09, 2.6, 2200, 14000); D.noise(o, 0.02, 0.5, 0.5, 4000, 15000, 0.01, 5); grains(o, 170, 0.005, 1.35, 2300, 9800, 0.008, 0.06, 0.34); return D.norm(o); }, 0.4],
  clink: [4, i => { const o = D.buf(0.25), f = [3100, 4200, 5300, 3700][i]; D.modes(o, 0, [[f, 0.035, 1], [f * 1.51, 0.025, 0.6], [f * 2.2, 0.014, 0.4]]); return D.norm(o, 0.7); }, 0.25],
  clay: [4, i => { const o = D.buf(0.16), f = [1150, 1500, 1900, 980][i]; D.modes(o, 0, [[f, 0.012, 1], [f * 1.6, 0.009, 0.6], [f * 2.4, 0.006, 0.4]]); D.noise(o, 0, 0.012, 0.9, 700, 6000); return D.norm(o, 0.7); }, 0.2],
  whoosh: [3, i => { const o = D.buf(0.5), r = D.buf(0.5); for (let q = 0; q < r.length; q++) r[q] = Math.random() * 2 - 1; const f = D.bp(r, seg([[0, 260], [0.16, 900 + i * 120], [0.5, 340]]), 1.3), e = seg([[0, 0], [0.13, 1], [0.5, 0]]); for (let q = 0; q < o.length; q++) o[q] = f[q] * e(q / D.sr) * (0.8 + 0.2 * Math.sin(q / D.sr * 95)); return D.norm(o, 0.8); }, 0.1],
  // cloth: curtain brushed aside, laundry catching the ball
  cloth: [3, () => { const o = D.buf(0.55); D.noise(o, 0, 0.3, 1.1, 350, 3400, 0.03, 3); for (let n = 0; n < 16; n++) D.noise(o, Math.random() * 0.38, 0.05, 0.5 + Math.random() * 0.6, 900, 5200, 0.012, 3); return D.norm(o, 0.75); }, 0.16],
  flap: [2, () => { const o = D.buf(0.5); D.modes(o, 0, [[68, 0.05, 1], [112, 0.035, 0.6]], 0.8, 0.4); D.noise(o, 0, 0.14, 2.0, 120, 1500, 0.004, 5); D.noise(o, 0.04, 0.3, 0.7, 500, 3600, 0.03, 4); return D.norm(o); }, 0.16],
  splash: [2, () => { const o = D.buf(1.3); D.noise(o, 0, 0.45, 2.2, 300, 4200, 0.006, 5); D.noise(o, 0.12, 0.8, 0.7, 900, 7000, 0.05, 4); for (let n = 0; n < 60; n++) { const t = 0.03 + Math.pow(Math.random(), 1.4) * 0.95, f = 420 + Math.random() * 1700, d = 0.006 + Math.random() * 0.016, s0 = (t * D.sr) | 0; let ph = 0; for (let i = 0; i < d * 5 * D.sr && s0 + i < o.length; i++) { const u = i / D.sr; ph += TAU * f * (1 + u * 9) / D.sr; o[s0 + i] += Math.sin(ph) * Math.exp(-u / d) * 0.3 * (0.3 + Math.random() * 0.02); } } return D.norm(o); }, 0.25],
  creak: [3, i => { const n = D.buf(0.75); let t = 0, r = 34 + i * 7; const g = seg([[0, r], [0.35, r * 2.3], [0.7, r * 1.3]]); while (t < 0.68) { n[(t * D.sr) | 0] += (0.6 + Math.random() * 0.4) * Math.sin(Math.PI * clamp(t / 0.68, 0, 1)); t += 1 / (g(t) * (0.86 + Math.random() * 0.28)); } const o = D.buf(0.75); [[620, 14, 1], [1130, 16, 0.9], [1840, 18, 0.55], [2750, 16, 0.3]].forEach(([f, q, a]) => D.mix(o, D.bp(n, f * (1 + i * 0.06), q), a)); return D.norm(o, 0.7); }, 0.35],
  motor: [2, () => { const o = D.buf(0.6), e = seg([[0, 0], [0.05, 1], [0.5, 0.9], [0.6, 0]]); let p = 0; const f = seg([[0, 60], [0.12, 118], [0.6, 112]]); for (let i = 0; i < o.length; i++) { const t = i / D.sr; p += f(t) / D.sr; const s = p - Math.floor(p); o[i] = ((s - 0.5) * 0.5 + Math.sin(TAU * p * 2) * 0.3 + (Math.random() - 0.5) * 0.35) * e(t); } const y = D.bp(o, 430, 0.9); D.modes(y, 0.5, [[205, 0.06, 0.6], [540, 0.05, 0.4], [1310, 0.04, 0.2]]); return D.norm(y, 0.75); }, 0.3],
  meow: [3, i => D.norm(D.voice(0.8, seg([[0, 430], [0.18, 690 + i * 50], [0.45, 640], [0.8, 400 - i * 20]]), [[seg([[0, 500], [0.2, 1050], [0.5, 900], [0.8, 480]]), 5, 1], [seg([[0, 2300], [0.2, 1900], [0.55, 1350], [0.8, 950]]), 7, 0.8], [3300, 7, 0.4]], seg([[0, 0], [0.09, 0.8], [0.3, 1], [0.55, 0.7], [0.8, 0]]), 0.05), 0.75), 0.25],
  hiss: [2, i => { const v = D.voice(0.75, seg([[0, 520], [0.12, 960 + i * 80], [0.3, 760], [0.75, 480]]), [[1200, 4, 1], [2500, 5, 0.9], [3800, 5, 0.6]], seg([[0, 0], [0.04, 1], [0.24, 0.9], [0.34, 0]]), 0.3), o = D.buf(0.95); D.mix(o, v, 2.2); D.noise(o, 0.26, 0.62, 1.0, 2600, 9500, 0.05, 2.5); return D.norm(o, 0.85); }, 0.25],
  parrot: [3, i => { const o = D.buf(0.9); for (let n = 0; n < 2 + (i & 1); n++) { const p = 1000 + Math.random() * 350; D.mix(o, D.voice(0.27, t => p * (1.25 - t * 1.7) + 190 * Math.sin(t * 430), [[2300, 3, 1], [3500, 4, 0.9], [5100, 4, 0.5]], seg([[0, 0], [0.02, 1], [0.18, 0.8], [0.27, 0]]), 0.5), 1, n * 0.27); } return D.norm(o, 0.75); }, 0.15],
  // short grumpy mumble for Mr. Vance
  grumble: [3, i => { const o = D.buf(1.0); let t = 0; for (let n = 0; n < 4; n++) { const L = 0.12 + Math.random() * 0.1, p = 88 + Math.random() * 26 + i * 6, f1 = 320 + Math.random() * 320, f2 = 850 + Math.random() * 700; D.mix(o, D.voice(L, q => p * (1.1 - q), [[f1, 7, 1], [f2, 9, 0.55], [2400, 8, 0.16]], seg([[0, 0], [0.03, 1], [L * 0.7, 0.8], [L, 0]]), 0.012), 1, t); t += L + 0.025; } return D.norm(o, 0.8); }, 0.12],
  // people cheering and clapping
  cheer: [1, () => { const L = 3.2, o = D.buf(L); for (let v = 0; v < 15; v++) { const p = (v % 3 ? 210 : 330) * (0.85 + Math.random() * 0.45), len = 0.9 + Math.random() * 1.1, up = 1.25 + Math.random() * 0.4, a = v % 2; D.mix(o, D.voice(len, seg([[0, p], [0.25, p * up], [len, p * 0.85]]), a ? [[720, 5, 1], [1180, 6, 0.8], [2700, 7, 0.3]] : [[430, 5, 1], [830, 6, 0.7], [2500, 7, 0.22]], seg([[0, 0], [0.12, 1], [len * 0.7, 0.8], [len, 0]]), 0.14), 0.32, Math.random() * 0.7); } const e = seg([[0, 0.2], [0.5, 1], [1.8, 0.85], [3.1, 0]]); for (let c = 0; c < 18; c++) { const gap = 0.17 + Math.random() * 0.07, f = 850 + Math.random() * 1100; for (let t = Math.random() * 0.3; t < 3; t += gap * (0.92 + Math.random() * 0.16)) { const v = e(t) * (0.35 + Math.random() * 0.4); D.modes(o, t, [[f, 0.005, 0.5], [f * 1.7, 0.003, 0.35]], v); D.noise(o, t, 0.022, 1.1 * v, 700, 5200, 0.0006, 7); } } return D.norm(o, 0.85); }, 0.3],
  tv: [1, () => { const o = D.buf(1.5), e = seg([[0, 0], [0.02, 1], [1.2, 0.8], [1.5, 0]]); let g = 1; for (let i = 0; i < o.length; i++) { if (Math.random() < 0.0009) g = 0.3 + Math.random() * 0.9; o[i] = ((Math.random() * 2 - 1) * 0.5 * g + Math.sin(i / D.sr * TAU * 120) * 0.05 + (Math.random() < 0.0016 ? 1 : 0)) * e(i / D.sr); } return D.norm(o, 0.7); }, 0.06],
  cuckoo: [1, () => { const o = D.buf(1.7); D.modes(o, 0, [[1800, 0.02, 0.3], [340, 0.02, 0.4]]); [[0.08, 784, 0.2], [0.34, 622, 0.32], [0.86, 784, 0.2], [1.12, 622, 0.36]].forEach(([t, f, L]) => { const s0 = (t * D.sr) | 0, n = L * D.sr | 0, e = seg([[0, 0], [0.03, 1], [L * 0.6, 0.8], [L, 0]]); let l = 0; for (let i = 0; i < n; i++) { const u = i / D.sr; l += ((Math.random() * 2 - 1) - l) * 0.2; o[s0 + i] += (Math.sin(TAU * f * u) + 0.12 * Math.sin(TAU * f * 3 * u) + l * 0.22) * e(u) * 0.6; } }); return D.norm(o, 0.8); }, 0.2],
  // small bell used for scoring, struck brass rather than a beep
  bell: [1, () => { const o = D.buf(1.6); D.modes(o, 0, [[1046.5, 0.38, 1], [1049, 0.34, 0.4], [2093 * 1.003, 0.2, 0.42], [2813, 0.14, 0.26], [4186, 0.07, 0.16], [5650, 0.04, 0.1]]); D.noise(o, 0, 0.005, 0.5, 2000, 9000); return D.norm(o, 0.7); }, 0.3],
  click: [2, i => { const o = D.buf(0.09); D.modes(o, 0, [[410 + i * 60, 0.008, 1], [980 + i * 90, 0.005, 0.6], [2350, 0.003, 0.3]]); D.noise(o, 0, 0.006, 0.8, 900, 6000); return D.norm(o, 0.7); }, 0.04],
  // ambience
  city: [1, () => { const L = 8, o = D.buf(L); let b = 0, l = 0, h = 0; for (let i = 0; i < o.length; i++) { const w = Math.random() * 2 - 1; b = b * 0.9975 + w * 0.05; l += (w - l) * 0.045; h += (l - h) * 0.012; const t = i / o.length * TAU; o[i] = b * 0.7 * (1 + 0.35 * Math.sin(t * 2)) + (l - h) * 1.3 * (1 + 0.4 * Math.sin(t * 3 + 1)); } const x = D.sr | 0, n = o.length; for (let i = 0; i < x; i++) { const k = i / x; o[i] = o[i] * k + o[n - x + i] * (1 - k); } return D.norm(o.subarray(0, n - x).slice(), 0.6).map((v, i, a) => i > a.length - 400 ? v / Math.max(0.02, (a.length - 1 - i) / 400) * 1 : v).map(v => clamp(v, -0.7, 0.7)); }, 0],
  bird: [4, i => { const o = D.buf(1.3), base = [3300, 4300, 2700, 3800][i]; let t = 0; const n = [4, 7, 3, 5][i]; for (let k = 0; k < n; k++) { const L = 0.05 + Math.random() * 0.09, s0 = (t * D.sr) | 0, f0 = base * (0.9 + Math.random() * 0.3), f1 = f0 * (i & 1 ? 0.72 : 1.3); let ph = 0; for (let q = 0; q < L * D.sr && s0 + q < o.length; q++) { const u = q / (L * D.sr); ph += TAU * (lerp(f0, f1, u) + 170 * Math.sin(u * 40)) / D.sr; o[s0 + q] += Math.sin(ph) * Math.sin(Math.PI * u) * 0.8; } t += L + 0.03 + Math.random() * 0.09; } return D.norm(o, 0.5); }, 0.6],
  car: [2, i => { const o = D.buf(4.5), e = seg([[0, 0], [1.9 + i * .3, 1], [4.4, 0]]), n = D.buf(4.5); for (let q = 0; q < n.length; q++) n[q] = Math.random() * 2 - 1; const a = D.bp(n, seg([[0, 380], [2, 640], [4.5, 300]]), 0.8), b = D.bp(n, seg([[0, 96], [2.1, 92], [2.6, 80], [4.5, 76]]), 9); for (let q = 0; q < o.length; q++) { const v = e(q / D.sr); o[q] = (a[q] + b[q] * 0.8) * v * v; } return D.norm(o, 0.5); }, 0.3],
  dog: [2, i => { const o = D.buf(0.75); for (let n = 0; n < 2; n++) D.mix(o, D.voice(0.2, seg([[0, 300], [0.04, 430 + i * 60], [0.2, 210]]), [[720, 4, 1], [1350, 5, 0.8], [2600, 5, 0.4]], seg([[0, 0], [0.012, 1], [0.1, 0.7], [0.2, 0]]), 0.08), 1, n * 0.34); return D.norm(o, 0.5); }, 0.9],
  cricket: [2, i => { const o = D.buf(0.9), f = 4350 + i * 330; for (let k = 0; k < 3; k++) for (let q = 0; q < 0.045 * D.sr; q++) { const u = q / D.sr, s = ((0.07 * k) * D.sr | 0) + q; o[s] += Math.sin(TAU * f * u) * Math.sin(Math.PI * u / 0.045) * (0.6 + 0.4 * Math.sin(TAU * 130 * u)); } return D.norm(o, 0.4); }, 0.3],
  // music kit
  kick: [1, () => { const o = D.buf(0.45); let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / D.sr; ph += TAU * (46 + 78 * Math.exp(-t * 34)) / D.sr; o[i] = Math.tanh(Math.sin(ph) * 1.5) * Math.exp(-t * 9); } D.noise(o, 0, 0.01, 0.5, 800, 4500); return D.norm(o); }, 0.03],
  snare: [2, i => { const o = D.buf(0.32); D.modes(o, 0, [[186, 0.045, 0.7], [331, 0.028, 0.4]], 1, 0.15); D.noise(o, 0, 0.2, 1.5, 900, 7800, 0.0008, 6); D.noise(o, 0.004 + i * 0.002, 0.03, 0.7, 2500, 9000); return D.norm(o); }, 0.14],
  hat: [3, i => { const o = D.buf(0.1); D.noise(o, 0, 0.05 + i * 0.015, 1.5, 6500, 15000, 0.0005, 6); D.modes(o, 0, [[7100, 0.008, 0.2], [8930, 0.007, 0.2], [10400, 0.006, 0.2]]); return D.norm(o, 0.6); }, 0.04],
  vinyl: [1, () => { const o = D.buf(5); let l = 0; for (let i = 0; i < o.length; i++) { l += ((Math.random() * 2 - 1) - l) * 0.3; o[i] = l * 0.05; } for (let n = 0; n < 60; n++) D.noise(o, Math.random() * 4.9, 0.004, 0.4 + Math.random() * 1.4, 700, 6000, 0.0003, 6); return D.norm(o, 0.5); }, 0]
};

// music note: electric piano (FM tine) or plucked upright bass, one buffer per pitch
function renderNote(kind, m) {
  const f = 440 * Math.pow(2, (m - 69) / 12), sr = Dsp.sr; let o;
  if (kind === 'ep') { o = D.buf(2.4); for (let i = 0; i < o.length; i++) { const t = i / sr, a = Math.min(1, t * 260); const md = Math.sin(TAU * f * t) * (0.9 * Math.exp(-t * 3) + 0.22), tn = Math.sin(TAU * f * 14 * t) * 0.13 * Math.exp(-t * 26); o[i] = Math.sin(TAU * f * t + md + tn) * Math.exp(-t * (1.1 + f / 700)) * a; } }
  else { const N = Math.round(sr / f), d = new Float32Array(N); let l = 0; o = D.buf(1.1); for (let i = 0; i < N; i++) { l += ((Math.random() * 2 - 1) - l) * 0.16; d[i] = l; } let p = 0, prev = 0; for (let i = 0; i < o.length; i++) { const v = d[p], q = (v + prev) * 0.4985; prev = v; d[p] = q; p = (p + 1) % N; const t = i / sr; o[i] = v * 1.6 + Math.sin(TAU * f * t) * 0.16 * Math.exp(-t * 4); } }
  return D.norm(o, 0.8);
}
// everything above also runs inside a worker, so slow phones never hitch while sounds are prepared
function audioWorkerSource() {
  const m = o => '{' + Object.keys(o).filter(k => k !== 'sr').map(k => o[k].toString()).join(',\n') + '}';
  return `'use strict';const TAU=Math.PI*2,clamp=${clamp},lerp=${lerp},smooth=${smooth};const Dsp=${m(Dsp)};Dsp.sr=${Dsp.sr};const D=Dsp,seg=${seg};${grains}\n${renderNote}\n`
    + `const SOUNDS={${Object.keys(SOUNDS).map(k => k + ':' + SOUNDS[k][1].toString()).join(',\n')}};`
    + 'onmessage=e=>{const [k,n,i]=e.data;const d=n==="note"?renderNote(k,i):SOUNDS[n](i);postMessage([k,n,i,d],[d.buffer]);};';
}

const Sfx = {
  ctx: null, out: null, sfx: null, mus: null, loops: {}, bank: {}, last: {}, queue: [], ev: 6,
  init() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    Dsp.sr = c.sampleRate;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -10; comp.ratio.value = 3.5; comp.attack.value = 0.004; comp.release.value = 0.18;
    comp.connect(c.destination);
    this.out = c.createGain(); this.out.gain.value = 0.95; this.out.connect(comp);
    this.sfx = c.createGain(); this.sfx.connect(this.out);
    this.mus = c.createGain(); this.mus.connect(this.out);
    // street reverb: slap-back off the houses, then a dark diffuse tail
    const n = c.sampleRate * 1.3 | 0, ir = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let l = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate, a = 0.55 * Math.exp(-t * 2.4) + 0.08; l += ((Math.random() * 2 - 1) - l) * a; d[i] = t < 0.012 ? 0 : l * Math.exp(-t * 5.2) * 0.42; } for (const [t, v] of [[0.017, .5], [0.029, .42], [0.043, .36], [0.061, .28], [0.088, .2], [0.121, .13]]) { const s = ((t + ch * 0.0037) * c.sampleRate) | 0; for (let k = 0; k < 40; k++) d[s + k] += v * Math.exp(-k / 9) * (Math.random() * 0.8 + 0.2); } }
    this.rev = c.createConvolver(); this.rev.normalize = true; this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 1.5; this.rev.connect(rg); rg.connect(this.sfx);
    const len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = b;
    this.apply();
    // render the most used sounds first, a slice at a time, so the game never stutters
    const first = ['click', 'whoosh', 'bounce', 'brick', 'floor', 'cloth', 'bell', 'kick', 'snare', 'hat', 'stone', 'frame', 'metal'];
    first.concat(Object.keys(SOUNDS).filter(k => first.indexOf(k) < 0)).forEach(k => { for (let i = 0; i < SOUNDS[k][0]; i++) this.queue.push(['', k, i]); });
    Music.pitches().forEach(([k, m], i) => this.queue.splice(20 + i * 2, 0, [k, 'note', m]));
    const slices = () => { const q = this.queue.shift(); if (!q) return; if (q[1] === 'note') Music.note(q[0], q[2], true); else this.get(q[1], q[2], true); setTimeout(slices, 30); };
    try {
      const w = this.worker = new Worker(URL.createObjectURL(new Blob([audioWorkerSource()], { type: 'text/javascript' }))), left = this.queue.slice(); let n = left.length;
      w.onmessage = e => { const [k, name, i, d] = e.data; if (name === 'note') Music.notes[k + i] = this.wrap(d); else this.bank[name + i] = this.wrap(d); this.queue.shift(); if (!--n) w.terminate(); };
      w.onerror = () => { w.terminate(); this.worker = null; slices(); };
      left.forEach(q => w.postMessage(q));
    } catch (e) { this.worker = null; setTimeout(slices, 30); }
    Music.start();
  },
  wrap(d) { const b = this.ctx.createBuffer(1, d.length, this.ctx.sampleRate); b.getChannelData(0).set(d); return b; },
  // null while the worker has not delivered it yet (only the very short ones are rendered on the spot)
  get(name, i, force) {
    const k = name + i; if (this.bank[k]) return this.bank[k];
    if (this.worker && !force && ['click', 'whoosh', 'bounce'].indexOf(name) < 0) return null;
    return (this.bank[k] = this.wrap(SOUNDS[name][1](i)));
  },
  apply() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfx.gain.setTargetAtTime(Save.data.sound ? 1 : 0, t, 0.02);
    this.mus.gain.setTargetAtTime(Save.data.music ? 0.34 : 0, t, 0.08);
  },
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); },
  resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume(); },
  get ok() { return !!(this.ctx && Save.data.sound && this.ctx.state === 'running'); },
  T(delay) { return this.ctx.currentTime + (delay || 0); },
  // o: vol, rate, pan (-1..1), delay, lp (muffled, e.g. inside a room), send, at, dest
  play(name, o = {}) {
    if (!o.dest && !this.ok) return;
    const c = this.ctx, S = SOUNDS[name]; let i = (Math.random() * S[0]) | 0; if (S[0] > 1 && i === this.last[name]) i = (i + 1) % S[0]; this.last[name] = i;
    const b = this.get(name, i); if (!b) return;
    const s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = (o.rate || 1) * (o.exact ? 1 : rand(0.97, 1.03));
    const g = c.createGain(); g.gain.value = o.vol == null ? 0.7 : o.vol; let n = s;
    if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = 0.5; n.connect(f); n = f; }
    n.connect(g); let e = g;
    if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(o.pan, -0.8, 0.8); g.connect(p); e = p; }
    e.connect(o.dest || this.sfx);
    const sv = o.send == null ? S[2] : o.send; if (sv > 0 && !o.dest) { const w = c.createGain(); w.gain.value = sv; e.connect(w); w.connect(this.rev); }
    s.start(o.at || this.T(o.delay)); return s;
  },

  // ---- game sounds ----
  bounce(i = 1, where = 'street', x = 0) { if (where === 'room') this.play('floor', { vol: 0.75 * i, lp: 2600, pan: x * 0.2 }); else this.play('bounce', { vol: 0.2 + 0.72 * i, rate: 0.94 + i * 0.07, lp: 1800 + 9000 * i, pan: x * 0.2 }); },
  sill() { this.play('stone', { vol: 0.75 }); },
  whoosh(p = 1) { this.play('whoosh', { vol: 0.22 + 0.4 * p, rate: 0.85 + 0.4 * p }); },
  thud() { this.play('brick', { vol: 0.85 }); },
  clang() { this.play('frame', { vol: 0.85 }); },
  wood() { this.play('shutter', { vol: 0.8 }); },
  steel() { this.play('steel', { vol: 0.7 }); },
  shatter(bright = 1) { if (bright > 1) { this.play('glass', { vol: 1 }); this.play('glass', { vol: 0.5, delay: 0.09, rate: 1.15 }); } else this.play('pottery', { vol: 0.95 }); },
  tick(glass, v = 1) { this.play(glass ? 'clink' : 'clay', { vol: 0.32 * v, rate: rand(0.85, 1.2) }); },
  meow(angry) { this.play(angry ? 'hiss' : 'meow', { vol: angry ? 0.75 : 0.4 }); },
  creak() { this.play('creak', { vol: 0.4 }); },
  zap() { this.play('motor', { vol: 0.4 }); },
  pots() { this.play('pots', { vol: 0.75, lp: 6500 }); },
  crash() { this.play('things', { vol: 0.75, lp: 5000 }); },
  swish(x = 0) { this.play('cloth', { vol: 0.8, pan: x * 0.2 }); },
  splash() { this.play('splash', { vol: 0.7 }); },
  fwump() { this.play('flap', { vol: 0.85 }); },
  chirp() { this.play('parrot', { vol: 0.6 }); },
  cuckoo() { this.play('cuckoo', { vol: 0.6 }); },
  tvStatic() { this.play('tv', { vol: 0.3, lp: 5000 }); },
  ding(p = 0) { this.play('bell', { vol: 0.34, rate: Math.pow(2, [0, 2, 4, 7, 9, 12, 14][clamp(p | 0, 0, 6)] / 12), exact: true }); },
  click() { this.play('click', { vol: 0.4 }); },
  // soft syllable while dialogue is typed
  blip(p) {
    if (!this.ok) return; const c = this.ctx, t = this.T(), o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'triangle'; o.frequency.value = p * 0.6 * rand(0.92, 1.12); f.type = 'bandpass'; f.frequency.value = rand(500, 1100); f.Q.value = 2;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.2, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07); o.connect(f); f.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.09);
  },
  grumble() { this.play('grumble', { vol: 0.6 }); },
  cheer() { this.play('cheer', { vol: 0.7 }); },
  brass(t, f, dur, vol) {
    const c = this.ctx, fl = c.createBiquadFilter(), g = c.createGain(), v = c.createOscillator(), vg = c.createGain(), w = c.createGain();
    fl.type = 'lowpass'; fl.Q.value = 0.8; fl.frequency.setValueAtTime(f * 1.2, t); fl.frequency.linearRampToValueAtTime(f * 5, t + 0.07); fl.frequency.exponentialRampToValueAtTime(f * 2.4, t + dur);
    v.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.006, t + dur * 0.8); v.connect(vg);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.045); g.gain.setValueAtTime(vol * 0.85, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    [-6, 0, 7].forEach(dt => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.985, t); o.frequency.linearRampToValueAtTime(f, t + 0.05); o.detune.value = dt; vg.connect(o.frequency); o.connect(fl); o.start(t); o.stop(t + dur + 0.05); });
    fl.connect(g); g.connect(this.sfx); w.gain.value = 0.4; g.connect(w); w.connect(this.rev); v.start(t); v.stop(t + dur + 0.05);
  },
  fanfare(big) {
    if (!this.ok) return; const t = this.T();
    [[392, 0, 0.16], [523, 0.15, 0.16], [659, 0.3, 0.16], [784, 0.45, 0.55]].forEach(([f, d, l]) => this.brass(t + d, f, l, 0.075));
    [262, 392, 523, 659].forEach(f => this.brass(t + 0.72, f, big ? 1.5 : 1.0, 0.05));
    if (big) [[659, 1.7], [698, 1.87], [784, 2.04]].forEach(([f, d]) => this.brass(t + d, f, 0.7, 0.07));
  },
  fail() { if (!this.ok) return; const t = this.T(); [[294, 0, 0.3], [277, 0.32, 0.3], [262, 0.64, 0.3], [247, 0.96, 0.95]].forEach(([f, d, l]) => this.brass(t + d, f, l, 0.075)); },
  // looping bed: fan, wind and street
  bed(name, buffer, setup) {
    if (this.loops[name]) return this.loops[name];
    const c = this.ctx, s = c.createBufferSource(); s.buffer = buffer; s.loop = true;
    const f = c.createBiquadFilter(), g = c.createGain(); g.gain.value = 0; setup(f, s); s.connect(f); f.connect(g); g.connect(this.sfx); s.start(0, Math.random() * buffer.duration * 0.8);
    return (this.loops[name] = { s, f, g });
  },
  loop(name, on) {
    if (name === 'fan') this.fan = on;
  },
  // called every frame: ambience follows the scene
  frame(dt) {
    if (!this.ok || !this.bank.city0) return;
    const t = this.ctx.currentTime, night = NIGHT > 0.5, wind = Math.abs(World.wind || 0);
    const ci = this.bed('city', this.get('city', 0), f => { f.type = 'lowpass'; f.frequency.value = 900; });
    const wi = this.bed('wind', this.noise, (f, s) => { f.type = 'bandpass'; f.Q.value = 0.7; s.playbackRate.value = 0.5; });
    const fa = this.bed('fan', this.noise, f => { f.type = 'lowpass'; f.frequency.value = 420; f.Q.value = 2; });
    const quiet = Game.mode === 'paused' ? 0.3 : 1, wob = 0.7 + 0.3 * Math.sin(t * 0.7) + 0.25 * Math.sin(t * 1.9 + 1);
    ci.g.gain.setTargetAtTime((night ? 0.1 : 0.14) * quiet, t, 0.5);
    wi.g.gain.setTargetAtTime(clamp(wind * 0.055, 0, 0.17) * wob * quiet, t, 0.25); wi.f.frequency.setTargetAtTime(240 + wind * 210 * wob, t, 0.3);
    fa.g.gain.setTargetAtTime(this.fan ? 0.3 * (1 + 0.25 * Math.sin(t * 58)) * quiet : 0, t, this.fan ? 0.008 : 0.2);
    if ((this.ev -= dt) < 0) {
      this.ev = rand(night ? 1.4 : 2.5, night ? 4 : 8); const r = Math.random(), pan = rand(-0.8, 0.8);
      if (night && r < 0.7) { for (let i = 0; i < 4; i++) this.play('cricket', { vol: 0.07, pan, delay: i * 0.42, exact: true }); }
      else if (r < 0.62) this.play('bird', { vol: rand(0.05, 0.13), pan }); else if (r < 0.86) this.play('car', { vol: rand(0.12, 0.24), pan: pan * 0.5 }); else this.play('dog', { vol: rand(0.05, 0.1), pan, lp: 1700 });
    }
  }
};

// ---------------------------------------------------------------- lo-fi streetball music played on modelled instruments
const Music = {
  timer: null, next: 0, step: 0, bpm: 88, night: false, intensity: 0, notes: {},
  start() {
    if (this.timer || !Sfx.ctx) return;
    const c = Sfx.ctx; this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 5200; this.tone.connect(Sfx.mus);
    this.next = c.currentTime + 0.6;
    this.timer = setInterval(() => this.tick(), 40);
  },
  tick() {
    const c = Sfx.ctx; if (!c || c.state !== 'running') return;
    const spb = 60 / this.bpm / 4;
    if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.2) { if (Save.data.music && this.next > c.currentTime - 0.02) this.play(this.step, this.next, spb); this.step = (this.step + 1) % 128; this.next += spb; }
  },
  note(kind, m, force) { const k = kind + m; return this.notes[k] || (Sfx.worker && !force ? null : (this.notes[k] = Sfx.wrap(renderNote(kind, m)))); },
  A: [[48, [55, 59, 64, 67]], [45, [55, 60, 64, 67]], [50, [53, 57, 60, 64]], [43, [53, 57, 59, 64]]],
  N: [[45, [55, 60, 64, 71]], [41, [55, 57, 60, 64]], [48, [55, 59, 62, 67]], [40, [56, 59, 62, 67]]],
  pitches() { const o = {}; this.A.concat(this.N).forEach(([r, c]) => { [0, 7, 10].forEach(d => { o['bass' + (r - 12 + d)] = ['bass', r - 12 + d]; }); c.forEach(m => { o['ep' + m] = ['ep', m]; o['ep' + (m + 12)] = ['ep', m + 12]; }); }); return Object.keys(o).map(k => o[k]); },
  hit(kind, m, t, vol, len, pan = 0) {
    const b = this.note(kind, m); if (!b) return;
    const c = Sfx.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.setValueAtTime(vol, t); g.gain.setTargetAtTime(0.0001, t + len, 0.09);
    let e = g; if (pan && c.createStereoPanner) { e = c.createStereoPanner(); e.pan.value = pan; g.connect(e); } s.connect(g); e.connect(this.tone); s.start(t); s.stop(t + len + 0.6);
  },
  play(s, t, spb) {
    const bar = (s >> 4) & 3, st = s & 15, [root, chord] = (this.night ? this.N : this.A)[bar], M = this.tone, hum = rand(-0.006, 0.006);
    t = Math.max(Sfx.ctx.currentTime, t + ((st & 1) ? spb * 0.24 : 0) + hum);
    const drum = (n, vol, rate) => Sfx.play(n, { dest: M, at: t, vol, rate });
    if (st === 0 || st === 10 || (st === 7 && bar & 1)) drum('kick', st ? 0.62 : 0.8);
    if (st === 4 || st === 12) drum('snare', 0.44); else if (st === 15 && bar === 3) drum('snare', 0.14);
    if (st % 2 === 0 || (this.intensity > 0.5 && st % 4 === 3)) drum('hat', (st % 4 === 2 ? 0.2 : 0.11) * rand(0.8, 1.1));
    const bp = { 0: 0, 3: 0, 6: 7, 8: 0, 11: 10, 14: 7 }[st]; if (bp !== undefined && !(st === 3 && bar === 2)) this.hit('bass', root - 12 + bp, t, 0.6, spb * (st ? 1.6 : 2.6));
    if (st === 0 || st === 7 || (st === 13 && bar === 3)) chord.forEach((m, i) => this.hit('ep', m, t + i * 0.011, (st ? 0.1 : 0.15) * rand(0.85, 1.1), spb * (st ? 3 : 6), (i - 1.5) * 0.18));
    // sparse melody, a different phrase every four bars
    const L = [{ 4: 2, 9: 3, 12: 1 }, { 6: 3, 10: 2 }, { 2: 1, 8: 3, 11: 2, 14: 3 }, { 5: 0, 10: 1 }][(bar + (s >> 6)) & 3][st];
    if (L !== undefined && (bar & 1 || this.intensity > 0.3)) this.hit('ep', chord[L] + 12, t, 0.11, spb * 3, 0.25);
    if (s % 32 === 0) Sfx.play('vinyl', { dest: M, at: t, vol: 0.1, exact: true });
  }
};

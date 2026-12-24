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
  // one-time "remove ads" purchase: no banner, no full-screen ads, and the rewards come without a video
  get noAds() { return this.has && !!this.call('adsRemoved'); },
  price() { return (this.has && this.call('removeAdsPrice')) || ''; },
  banner(on) { this._bn = on; on = on && !this.noAds; this.call('setBanner', !!on); document.documentElement.style.setProperty('--pb', on && this.has ? '64px' : '0px'); },
  vibrate(ms) { if (!Save.data.vibe) return; if (this.has) this.call('vibrate', ms | 0); else if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} } },
  rewardedReady() { return this.noAds ? true : this.has ? !!this.call('rewardedReady') : false; },
  showRewarded(cb) { if (this.noAds) { cb(true); return; } if (!this.has) { cb(false); return; } this._rcb = cb; this.call('showRewarded'); },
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
window.__onBilling = state => UI.onBilling(state);
window.__onReward = ok => { const c = Bridge._rcb; Bridge._rcb = null; if (c) c(!!ok); };
window.__onLevelEndDone = () => Bridge._done();


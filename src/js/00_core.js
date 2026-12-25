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
      sound: true, music: true, vibe: true, introSeen: false, beat: false, ach: {}, seen: {}, shots: 0, baskets: 0 };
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

// ---------------------------------------------------------------- Google Play Games (leaderboard + achievements)
const PlayGames = {
  get on() { return Bridge.has && !!Bridge.call('gamesAvailable'); },
  // remembered on the device, so whatever was earned offline or before signing in is sent later
  unlock(key) { const a = Save.data.ach; if (!a[key]) { a[key] = 1; Save.save(); } Bridge.call('achieve', key, 0); },
  basket(streak, f) {
    this.unlock('first_basket');
    if (streak >= 3) this.unlock('on_fire');
    if (streak >= 8) this.unlock('unstoppable');
    if (f.rim) this.unlock('bank_shot');
    if (f.curve) this.unlock('curveball');
    const n = Save.data.baskets; if (n % 5 === 0) this.legend();
  },
  legend() { const n = Math.min(200, Save.data.baskets | 0); if (n > 0) Bridge.call('achieve', 'legend', n); },
  // everything that can be read from the saved progress
  progress() {
    const d = Save.data;
    if (d.baskets > 0) this.unlock('first_basket');
    for (const k in d.stars) if (d.stars[k] === 3) { this.unlock('no_misses'); break; }
    if (d.unlocked >= 5 || d.beat) this.unlock('act_one');
    if (d.beat) this.unlock('vault');
    if (d.endlessBest >= 3000) this.unlock('night_owl');
    this.legend();
  },
  score(s) { if (s > 0) Bridge.call('submitScore', s | 0); },
  sync() { this.progress(); for (const k in Save.data.ach) Bridge.call('achieve', k, 0); this.score(Save.data.endlessBest); }
};
window.__onGames = ok => { if (ok) PlayGames.sync(); else UI.toast('Sign in to Google Play Games to see this.'); };
window.__onBilling = state => UI.onBilling(state);
window.__onReward = ok => { const c = Bridge._rcb; Bridge._rcb = null; if (c) c(!!ok); };
window.__onLevelEndDone = () => Bridge._done();


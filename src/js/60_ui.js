// =====================================================================
//  UI: screens, HUD, dialogs, comic intro, result/finale, boot & loop
// =====================================================================
const UI = {
  screens: ['title', 'intro', 'levels', 'skins', 'result', 'pause', 'finale', 'store'],
  show(id) {
    this.screens.forEach(s => $(s).classList.toggle('hidden', s !== id));
    const menu = id === 'title' || id === 'levels' || id === 'skins';
    Bridge.banner(menu);
    if (id) this.hud(false);
  },
  hud(on) { $('hud').classList.toggle('hidden', !on); if (!on) { $('combo').classList.remove('on'); $('hint').classList.add('hidden'); } },
  toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('on'), 1800); },

  // ---------------- HUD
  updateHUD() {
    const g = Game, c = g.cfg;
    $('lname').innerHTML = g.endless ? `<small>NIGHT SHIFT</small>#${g.endlessN + 1}` : `<small>LV ${c.id}</small>${c.name.toUpperCase()}`;
    $('scoreP').textContent = g.score.toLocaleString('en-US');
    let b = ''; for (let i = 0; i < g.maxBalls; i++) b += `<i class="${i < g.balls ? '' : 'gone'}"></i>`;
    if (g.endless && g.maxBalls > 5) b = b.replace(/<i class="gone"><\/i>/g, (m, o) => m);
    $('balls').innerHTML = b;
    if (g.endless) $('goal').textContent = `\u{1F3C0} ${g.scores}`;
    else if (c.boss) $('goal').textContent = 'BOSS';
    else { let s = ''; for (let i = 0; i < c.goal; i++) s += i < g.scores ? '✔' : '○'; $('goal').textContent = s; }
    const bb = $('bossBar'); bb.classList.toggle('hidden', !(c.boss && !g.endless));
    if (c.boss && !g.endless) this.bossHP(c.goal - g.scores);
    const cb = $('combo');
    if (g.streak >= 2) { cb.textContent = `COMBO x${(1 + 0.5 * Math.min(4, g.streak - 1)).toFixed(1).replace('.0', '')}${g.streak >= 3 ? ' \u{1F525}' : ''}`; cb.classList.add('on'); }
    else cb.classList.remove('on');
  },
  bossHP(hp) { let s = ''; for (let i = 0; i < 3; i++) s += `<b class="${i < hp ? '' : 'dead'}"></b>`; $('bossHP').innerHTML = s; },
  windHUD() {
    if (!Game.cfg) return;
    const w = World.wind, mph = Math.abs(w) * 5;
    const arrow = $('windArrow');
    const sx = w < 0 ? -1 : 1, len = 0.5 + Math.min(1, Math.abs(w) / 2.2) * 0.6;
    const tr = `scaleX(${sx * len})`;
    if (arrow._tr !== tr) { arrow.style.transform = tr; arrow._tr = tr; }
    let txt = mph < 0.3 ? 'CALM' : mph.toFixed(1) + ' MPH';
    if (World.updraft) txt += ' ⬆';
    if (World.gusty) txt += ' \u{1F4A8}';
    const wt = $('windTxt'); if (wt.textContent !== txt) wt.textContent = txt;
    arrow.style.opacity = mph < 0.3 ? 0.3 : 1;
  },
  levelCard(c, cb) {
    const el = $('card');
    $('cardN').textContent = typeof c.id === 'number' ? (c.boss ? 'BOSS LEVEL' : `LEVEL ${c.id}  ·  ${c.act === 1 ? 'GROUND FLOOR' : c.act === 2 ? 'FLOOR 2' : 'PENTHOUSE'}`) : c.id;
    $('cardT').textContent = c.name.toUpperCase();
    $('cardTip').textContent = c.tip;
    el.classList.remove('hidden', 'show'); void el.offsetWidth; el.classList.add('show');
    Sfx.click();
    let done = false;
    const fin = () => { if (done) return; done = true; el.classList.add('hidden'); wrap.removeEventListener('pointerdown', fin, true); cb(); };
    setTimeout(() => wrap.addEventListener('pointerdown', fin, true), 400);
    setTimeout(fin, 2600);
  },

  // ---------------- dialog
  dialog(lines, cb) {
    const prevMode = Game.mode; Game.mode = Game.mode === 'menu' ? 'menu' : 'dialog';
    const el = $('dialog'); el.classList.remove('hidden');
    let i = -1, typing = null, full = '';
    const next = () => {
      i++;
      if (i >= lines.length) { el.classList.add('hidden'); el.onpointerdown = null; if (Game.mode === 'dialog') Game.mode = prevMode === 'dialog' ? 'play' : prevMode; cb && cb(); return; }
      const [who, txt] = lines[i];
      el.className = (who === 'vance' ? 'vance right' : who === 'barnaby' ? 'right' : '');
      $('dlgFace').innerHTML = FACES[who]; $('dlgName').textContent = NAMES[who];
      const face = $('dlgFace'), bub = $('dlgTxt');
      face.style.animation = 'none'; void face.offsetWidth; face.style.animation = '';
      bub.style.animation = 'none'; void bub.offsetWidth; bub.style.animation = '';
      full = txt; let k = 0; bub.textContent = '';
      if (who === 'vance') { Sfx.grumble(); Game.shake = Math.max(Game.shake, 0.1); }
      if (who === 'barnaby') Sfx.meow(false);
      clearInterval(typing);
      typing = setInterval(() => { k++; bub.textContent = full.slice(0, k); if (k % 2 === 0 && full[k] !== ' ') Sfx.blip(VOICE[who]); if (k >= full.length) { clearInterval(typing); typing = null; } }, 28);
    };
    el.onpointerdown = (e) => { e.stopPropagation(); Sfx.init(); if (typing) { clearInterval(typing); typing = null; $('dlgTxt').textContent = full; } else next(); };
    this._dialogSkip = () => { clearInterval(typing); typing = null; i = lines.length - 1; next(); };
    next();
  },
  quip(who, txt, dur = 2) {
    const q = $('quip'); $('quipFace').innerHTML = FACES[who]; $('quipTxt').textContent = txt;
    q.classList.add('on'); if (who === 'vance') Sfx.grumble();
    clearTimeout(this._qt); this._qt = setTimeout(() => q.classList.remove('on'), dur * 1000);
  },

  // ---------------- comic intro
  intro(after) {
    this.show('intro'); let i = 0;
    const draw = () => {
      const P = INTRO[i];
      $('introArt').innerHTML = P.art; $('introCap').textContent = P.cap; $('introTxt').innerHTML = P.txt;
      $('introPg').textContent = `${i + 1} / ${INTRO.length}`;
      $('introNext').innerHTML = i === INTRO.length - 1 ? 'LET\'S GO! &#9654;' : 'NEXT &#9654;';
      const p = $('introPanel'); p.classList.remove('in'); void p.offsetWidth; p.classList.add('in');
      Sfx.whoosh(0.4);
    };
    const end = () => { Save.data.introSeen = true; Save.save(); after(); };
    $('introNext').onclick = () => { Sfx.click(); if (++i >= INTRO.length) end(); else draw(); };
    $('introSkip').onclick = () => { Sfx.click(); end(); };
    this._introBack = end;
    draw();
  },

  // ---------------- level select
  levels() {
    this.show('levels');
    const d = Save.data;
    $('progBar').style.width = (Math.min(12, d.beat ? 12 : d.unlocked - 1) / 12 * 100) + '%';
    const acts = [['ACT I', 'THE GROUND FLOOR'], ['ACT II', 'THE SECOND FLOOR'], ['ACT III', 'THE PENTHOUSE SIEGE']];
    let h = '';
    acts.forEach((a, ai) => {
      h += `<div class="act"><h3>${a[0]}<small>${a[1]}</small></h3><div class="grid">`;
      for (let k = 0; k < 4; k++) {
        const L = LEVELS[ai * 4 + k], locked = L.id > d.unlocked, st = d.stars[L.id] || 0;
        const cls = locked ? 'lock' : L.boss ? 'boss' : 'a' + L.act;
        h += `<div class="lv ${cls}" data-i="${ai * 4 + k}">${locked ? '&#128274;' : L.boss ? '&#9760;' : L.id}<div class="st">${[0, 1, 2].map(s => `<b class="${s < st ? 'on' : ''}">★</b>`).join('')}</div></div>`;
      }
      h += '</div></div>';
    });
    $('acts').innerHTML = h;
    $('acts').querySelectorAll('.lv').forEach(el => el.onclick = () => {
      const i = +el.dataset.i; Sfx.click();
      if (LEVELS[i].id > Save.data.unlocked) { this.toast('Clear the previous level first!'); return; }
      this.show(null); Game.startLevel(i);
    });
  },

  // ---------------- skins
  skinUnlocked(s) { const d = Save.data; if (d.skins[s.id]) return true; if (s.req < 99) return Save.totalStars() >= s.req; return false; },
  skins() {
    this.show('skins');
    const stars = Save.totalStars();
    $('sgrid').innerHTML = SKINS.map(s => {
      const un = this.skinUnlocked(s), sel = Save.data.skin === s.id;
      const img = ballCanvas(s).toDataURL('image/png');
      const req = un ? (sel ? 'EQUIPPED' : 'TAP TO EQUIP') : (s.req < 99 ? `★ ${stars}/${s.req}${Bridge.has ? (Bridge.noAds ? ' · tap for free' : ' · or watch an ad') : ''}` : s.desc);
      return `<div class="sk ${un ? '' : 'lock'} ${sel ? 'sel' : ''}" data-id="${s.id}"><div class="ball" style="background-image:url(${img})"></div><div class="nm">${s.name.toUpperCase()}</div><div class="req">${req}</div></div>`;
    }).join('');
    $('sgrid').querySelectorAll('.sk').forEach(el => el.onclick = () => {
      const s = SKINS.find(k => k.id === el.dataset.id); Sfx.click();
      if (this.skinUnlocked(s)) { Save.data.skin = s.id; Save.save(); Ball.setSkin(s.id); this.skins(); return; }
      if (s.req < 99 && Bridge.has) {
        if (!Bridge.rewardedReady()) { this.toast('No ad available right now. Try again soon!'); return; }
        Bridge.showRewarded(ok => { if (ok) { Save.data.skins[s.id] = true; Save.data.skin = s.id; Save.save(); Ball.setSkin(s.id); this.toast(s.name + ' unlocked!'); Sfx.ding(4); } this.skins(); });
        return;
      }
      this.toast(s.req < 99 ? `Collect ${s.req} stars to unlock` : 'Unlock: ' + s.desc);
    });
  },

  // ---------------- remove ads (one-time purchase)
  store(back) {
    this.show('store'); this._storeBack = back; this.syncStore();
  },
  syncStore() {
    const own = Bridge.noAds, price = Bridge.price(), b = $('buyBtn');
    $('adsBtn').classList.toggle('hidden', !Bridge.has || own); $('adsBtn2').classList.toggle('hidden', !Bridge.has || own);
    b.textContent = own ? 'THANK YOU!' : price ? 'BUY · ' + price : 'REMOVE ADS'; b.disabled = own;
    $('storeMsg').textContent = own ? 'Ads are gone for good. Enjoy the game!' : 'One payment. No subscription. Yours forever.';
    $('restoreBtn').classList.toggle('hidden', own);
  },
  onBilling(state) {
    const msg = { owned: 'Ads removed. Thank you!', pending: 'Payment pending. Ads go away once it clears.', error: 'Google Play is not available right now. Try again later.', none: 'No earlier purchase found on this account.' }[state];
    const open = !$('store').classList.contains('hidden');
    if (state === 'owned') { if (!Save.data.noAdsSeen) { Save.data.noAdsSeen = true; Save.save(); this.toast(msg); Sfx.ding(5); Sfx.cheer(); } else if (open) this.toast(msg); }
    else { if (state === 'revoked') { Save.data.noAdsSeen = false; Save.save(); } if (msg && (open || state === 'pending')) this.toast(msg); }
    if (state === 'owned' || state === 'revoked') Bridge.banner(!!Bridge._bn);
    this.syncStore();
  },

  // ---------------- results
  result(won, r) {
    this.show('result');
    const c = Game.cfg, p = $('resPanel');
    if (won) {
      const last = c.id === 12;
      p.innerHTML = `<h2>${pick(['LEVEL CLEAR!', 'NOTHING BUT NET!', 'SWISH CITY!'])}</h2>
        <div class="stars">${[0, 1, 2].map(i => `<i class="${i < r.stars ? 'on' : ''}" style="animation-delay:${0.25 + i * 0.25}s">★</i>`).join('')}</div>
        <div class="big">${r.score.toLocaleString('en-US')}</div><p class="dim">${r.newBest ? 'NEW BEST!' : 'BEST ' + r.best.toLocaleString('en-US')} · MISSES ${Game.misses}</p>
        ${last ? '' : '<button class="btn" id="rNext">NEXT LEVEL &#9654;</button>'}
        <button class="btn b2 small" id="rRetry">REPLAY</button> <button class="btn b3 small" id="rMenu">LEVELS</button>`;
      [0, 1, 2].forEach(i => { if (i < r.stars) setTimeout(() => Sfx.ding(i * 2), 300 + i * 250); });
      const nx = $('rNext'); if (nx) nx.onclick = () => { Sfx.click(); Bridge.levelEnd(c.id, () => { this.show(null); Game.startLevel(Game.idx + 1); }); };
    } else {
      const canAd = Bridge.rewardedReady() && !Game.usedContinue, tag = Bridge.noAds ? 'FREE' : 'AD';
      p.innerHTML = `<h2 class="bad">OUT OF BALLS!</h2>
        <div style="display:flex;align-items:center;margin:calc(var(--u)*3) 0;text-align:left"><div style="margin-right:calc(var(--u)*3);width:calc(var(--u)*20);height:calc(var(--u)*20);flex:none;border:3px solid #1b0f22;border-radius:12px;overflow:hidden">${FACES.vance}</div><p>"${pick(['Ha! Back to the quiet life, punk.', 'Silence is golden. Like MY hoops.', 'Tick tock, kid. Tick... tock.', 'The HOA always wins!'])}"</p></div>
        ${canAd ? `<button class="btn b4" id="rAd">&#9654; +3 BALLS <span class="tag">${tag}</span></button>` : ''}
        <button class="btn" id="rRetry">TRY AGAIN</button> <button class="btn b3 small" id="rMenu">LEVELS</button>`;
      const ad = $('rAd'); if (ad) ad.onclick = () => { Sfx.click(); Bridge.showRewarded(ok => { if (ok) { this.show(null); this.hud(true); Game.continueRun(); } else this.toast('Watch the whole ad to get the balls.'); }); };
    }
    $('rRetry').onclick = () => { Sfx.click(); Bridge.levelEnd(c.id, () => { this.show(null); Game.startLevel(Game.idx); }); };
    $('rMenu').onclick = () => { Sfx.click(); Bridge.levelEnd(c.id, () => this.levels()); };
  },
  endlessOver(r) {
    this.show('result');
    const canAd = Bridge.rewardedReady() && !Game.usedContinue;
    $('resPanel').innerHTML = `<h2 class="bad">SHIFT OVER!</h2><p>NIGHT SHIFT SCORE</p><div class="big">${r.score.toLocaleString('en-US')}</div>
      <p class="dim">${r.newBest ? '\u{1F3C6} NEW BEST!' : 'BEST ' + r.best.toLocaleString('en-US')} · ${r.baskets} BASKETS</p>
      ${r.score >= 3000 ? '<p>\u{1F570} Vance\'s Clock ball unlocked!</p>' : ''}
      ${canAd ? `<button class="btn b4" id="rAd">&#9654; +3 BALLS <span class="tag">${Bridge.noAds ? 'FREE' : 'AD'}</span></button>` : ''}
      <button class="btn" id="rRetry">PLAY AGAIN</button> ${PlayGames.on ? '<button class="btn b2 small" id="rBoard">LEADERBOARD</button> ' : ''}<button class="btn b3 small" id="rMenu">MENU</button>`;
    const bd = $('rBoard'); if (bd) bd.onclick = () => { Sfx.click(); Bridge.call('showLeaderboard'); };
    const ad = $('rAd'); if (ad) ad.onclick = () => { Sfx.click(); Bridge.showRewarded(ok => { if (ok) { this.show(null); this.hud(true); Game.continueRun(); } }); };
    $('rRetry').onclick = () => { Sfx.click(); Bridge.levelEnd(99, () => { this.show(null); Game.startEndless(); }); };
    $('rMenu').onclick = () => { Sfx.click(); Bridge.levelEnd(99, () => this.title()); };
  },
  finale() {
    Game.mode = 'finale';
    World.build({ act: 1, finale: true, wind: 0, windows: [{ x: 0, y: 2.95, w: 1.6, h: 1.4, room: 'tv', pts: 0 }] });
    // the hoops are back on the street, with the kids
    const kids = [];
    [-2.2, 0, 2.2].forEach((x, i) => {
      const pole = mesh(G.cyl(0.08, 0.08, 3.0, 10), MT(0x49607e, 0.45, 0.6), x, 1.5, 4.5, World.group);
      const h = makeHoop(i === 1, 1.0); h.position.set(x, 3.0, 4.6); h.rotation.y = Math.PI; World.group.add(h);
      for (let k = 0; k < 2; k++) { const P = makePerson({ color: [0xe0204a, 0x3fc4ff, 0x6fe04a, 0xffb02e, 0xb08aff, 0xff6a9a][i * 2 + k], scale: 0.7 }); P.g.position.set(x + (k ? 0.6 : -0.6), 0.16, 3.4); P.base = 0.16; World.group.add(P.g); kids.push(P); }
    });
    World.upd.push((dt, t) => { kids.forEach((k, i) => { if (k.jump <= 0 && Math.random() < dt * 0.6) k.react(); k.update(dt, t + i); }); if (Math.random() < dt * 2) FX.conf.emit({ x: rand(-3, 3), y: rand(5, 8), z: rand(1, 5), n: 12, speed: 2, grav: 2, drag: 1, life: 2.5, size: 0.06, sway: 5, colors: [0xe0b040, 0xc8384a, 0x4a90b0, 0x6a9a58] }); });
    kids.forEach(k => World.mergePerson(k)); World.finish(World.group);
    Ball.group.visible = false; Ball.wallSh.visible = Ball.groundSh.visible = false;
    this.show('finale');
    const d = Save.data;
    $('finale').innerHTML = `<div class="ttl" style="font-size:calc(var(--u)*12)">SWISH!<b>THE HOOPS ARE BACK!</b></div>
      <div class="panel" style="margin-top:calc(var(--u)*8)"><p>Mr. Vance's vault is busted and Sunset Valley is loud again. Every evening, the kids play at the corner court until dark... and Mr. Vance has finally bought earplugs.</p>
      <div class="stars"><i class="on">★</i><i class="on">★</i><i class="on">★</i></div>
      <p>TOTAL STARS: ${Save.totalStars()} / 36 · BASKETS: ${d.baskets}</p><p style="color:#c08a00">\u{1F3C6} GOLDEN HOOP BALL UNLOCKED!</p>
      <button class="btn b3" id="fEndless">NIGHT SHIFT (ENDLESS)</button><button class="btn b2 small" id="fMenu">MAIN MENU</button></div>
      <div class="credit" style="margin-top:auto;font-size:calc(var(--u)*3.2);text-shadow:0 2px 0 #1b0f22">WINDOW HOOPS · A MAXIMASOFT GAME</div>`;
    $('fEndless').onclick = () => { Sfx.click(); this.show(null); Game.startEndless(); };
    $('fMenu').onclick = () => { Sfx.click(); this.title(); };
  },

  title() {
    Game.mode = 'menu'; Game.endless = false;
    const L = LEVELS[Math.min(11, Save.data.unlocked - 1)];
    Game.cfg = Object.assign({}, L, { guide: 0 });
    World.build(Game.cfg); Ball.reset(); Ball.group.visible = false; Ball.wallSh.visible = Ball.groundSh.visible = false;
    clearPopups();
    $('endlessBtn').querySelector('.tag').textContent = Save.data.unlocked >= 5 ? (Save.data.endlessBest ? 'BEST ' + Save.data.endlessBest : 'ENDLESS') : '\u{1F512} LV 5';
    $('playBtn').textContent = Save.data.unlocked > 1 || Save.data.beat ? (Save.data.beat ? 'PLAY AGAIN' : 'CONTINUE · LV ' + Save.data.unlocked) : 'PLAY';
    this.show('title');
    ['boardBtn', 'achBtn'].forEach(i => $(i).classList.toggle('hidden', !PlayGames.on));
    this.syncToggles(); this.syncStore();
  },
  syncToggles() {
    const d = Save.data;
    ['sndBtn', 'sndBtn2'].forEach(i => $(i).classList.toggle('off', !d.sound));
    ['musBtn', 'musBtn2'].forEach(i => $(i).classList.toggle('off', !d.music));
    $('vibBtn').classList.toggle('off', !d.vibe);
    $('gfxBtn').textContent = 'GRAPHICS: ' + ['LOW', 'MEDIUM', 'HIGH'][Quality.level];
  },
  pause() {
    if (Game.mode !== 'play' && Game.mode !== 'intro') return;
    Input.down = false; Guide.hide(); $('power').classList.remove('on');
    Game.prevMode = Game.mode; Game.mode = 'paused';
    $('pause').classList.remove('hidden');
    $('privBtn').classList.toggle('hidden', Bridge.noAds || !Bridge.privacyRequired()); this.syncStore();
    this.syncToggles();
  },
  resume() { $('pause').classList.add('hidden'); Game.mode = Game.prevMode || 'play'; },

  init() {
    const tog = (k) => { Sfx.init(); Save.data[k] = !Save.data[k]; Save.save(); Sfx.apply(); this.syncToggles(); Sfx.click(); };
    ['sndBtn', 'sndBtn2'].forEach(i => $(i).onclick = () => tog('sound'));
    ['musBtn', 'musBtn2'].forEach(i => $(i).onclick = () => tog('music'));
    $('vibBtn').onclick = () => { tog('vibe'); Bridge.vibrate(40); };
    $('playBtn').onclick = () => {
      Sfx.init(); Sfx.click();
      const start = () => { this.show(null); Game.startLevel(Save.data.beat ? 0 : Math.min(11, Save.data.unlocked - 1)); };
      if (!Save.data.introSeen) this.intro(start); else start();
    };
    $('storyBtn').onclick = () => { Sfx.init(); Sfx.click(); this.intro(() => this.title()); };
    $('levelsBtn').onclick = () => { Sfx.init(); Sfx.click(); this.levels(); };
    $('skinsBtn').onclick = () => { Sfx.init(); Sfx.click(); this.skins(); };
    $('endlessBtn').onclick = () => {
      Sfx.init(); Sfx.click();
      if (Save.data.unlocked < 5) { this.toast('Clear Level 4 to unlock the Night Shift!'); return; }
      this.show(null); Game.startEndless();
    };
    $('levelsBack').onclick = () => { Sfx.click(); this.title(); };
    $('skinsBack').onclick = () => { Sfx.click(); this.title(); };
    $('pauseBtn').onclick = () => { Sfx.click(); this.pause(); };
    $('resumeBtn').onclick = () => { Sfx.click(); this.resume(); };
    $('restartBtn').onclick = () => { Sfx.click(); $('pause').classList.add('hidden'); Game.restart(); };
    $('quitBtn').onclick = () => { Sfx.click(); $('pause').classList.add('hidden'); this.title(); };
    $('gfxBtn').onclick = () => { Sfx.click(); Save.data.gfxManual = true; Quality.set((Quality.level + 2) % 3); this.syncToggles(); };
    $('adsBtn').onclick = () => { Sfx.init(); Sfx.click(); this.store(() => this.title()); };
    $('adsBtn2').onclick = () => { Sfx.click(); $('pause').classList.add('hidden'); this.store(() => { this.show(null); this.hud(true); Bridge.banner(false); Game.mode = 'paused'; $('pause').classList.remove('hidden'); this.syncStore(); }); };
    $('storeBack').onclick = () => { Sfx.click(); this._storeBack(); };
    $('buyBtn').onclick = () => { Sfx.click(); Bridge.call('buyRemoveAds'); };
    $('restoreBtn').onclick = () => { Sfx.click(); Bridge.call('restorePurchases'); };
    $('boardBtn').onclick = () => { Sfx.init(); Sfx.click(); Bridge.call('showLeaderboard'); };
    $('achBtn').onclick = () => { Sfx.init(); Sfx.click(); Bridge.call('showAchievements'); };
    $('privBtn').onclick = () => Bridge.showPrivacy();
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pause(); Sfx.suspend(); } else Sfx.resume(); });
    wrap.addEventListener('pointerdown', () => Sfx.init(), true);
  }
};

// Android back button: returns true when handled in-game
window.__back = function () {
  try {
    if (!$('dialog').classList.contains('hidden')) { UI._dialogSkip && UI._dialogSkip(); return true; }
    if (!$('store').classList.contains('hidden')) { UI._storeBack(); return true; }
    if (Game.mode === 'paused') { UI.resume(); return true; }
    if (Game.mode === 'play' || Game.mode === 'intro') { UI.pause(); return true; }
    if (!$('intro').classList.contains('hidden')) { UI._introBack && UI._introBack(); return true; }
    if (!$('title').classList.contains('hidden')) return false;
    UI.title(); return true;
  } catch (e) { return false; }
};
window.__onPause = () => { UI.pause(); Sfx.suspend(); };
window.__onResume = () => Sfx.resume();

// ---------------------------------------------------------------- resize & loop
function resize() {
  const W = window.innerWidth, H = window.innerHeight;
  let w, h;
  if (W / H < 0.62) { w = W; h = H; }            // phone-shaped: full screen
  else { h = H; w = Math.round(H * 9 / 16); if (w > W) { w = W; h = Math.round(W * 16 / 9); } }
  wrap.style.width = w + 'px'; wrap.style.height = h + 'px';
  VIEW_W = w; VIEW_H = h;
  document.documentElement.style.setProperty('--u', (w / 100) + 'px');
  const pr = Math.min(window.devicePixelRatio || 1, Quality.ratio, 1100 / w);
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  fxScale();
}
window.addEventListener('resize', resize);

let _last = performance.now(), _frames = 0, _fpsT = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const rdt = Math.min(0.05, Math.max(0, (now - _last) / 1000)); _last = now;
  Quality.frame(rdt); Sfx.frame(rdt); Game.frame(rdt, now / 1000);
  fxScale();
  renderer.render(scene, camera);
}

function boot() {
  resize();
  initSharedMats(); Debris.init();
  Ball.init(); Guide.init(); Input.init(); UI.init();
  Quality.init();
  UI.title();
  $('loading').classList.add('hidden');
  requestAnimationFrame(loop);
  if (location.hash.startsWith('#lv')) { const n = parseInt(location.hash.slice(3)) || 1; Save.data.introSeen = true; Save.data.seen = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1, 9: 1, 10: 1, 11: 1, 12: 1 }; UI.show(null); Game.startLevel(n - 1); }
}
boot();

// =====================================================================
//  Campaign: 12 levels, story beats, character portraits
// =====================================================================
const LEVELS = [
  { id: 1, act: 1, name: 'The First Shot', goal: 2, wind: 0, guide: 1, reticle: true,
    windows: [{ x: 0, y: 2.95, w: 2.4, h: 1.7, room: 'kitchen', pts: 100 }],
    tip: 'Swipe UP and release. A longer swipe throws higher!' },
  { id: 2, act: 1, name: 'The Living Room', goal: 3, wind: 0.7, guide: 1, reticle: true,
    windows: [{ x: 0.55, y: 3.45, w: 1.6, h: 1.4, room: 'tv', pts: 100 }],
    tip: 'A mild breeze! Watch the curtains and the wind arrow.' },
  { id: 3, act: 1, name: 'Flower Pot Hazard', goal: 3, wind: -0.8, guide: 0.85,
    windows: [{ x: -0.45, y: 3.2, w: 1.7, h: 1.45, room: 'parrot', pts: 100, pots: 2 }],
    tip: 'Smash a pot on the way in for a MESSY SHOT bonus!' },
  { id: 4, act: 1, name: 'Double Window Choice', goal: 3, wind: 0.5, guide: 0.75,
    windows: [{ x: -1.25, y: 3.0, w: 1.7, h: 1.5, room: 'tv', pts: 100 }, { x: 1.55, y: 3.45, w: 0.85, h: 1.25, room: 'sleeper', pts: 300, golden: true }],
    tip: 'The narrow GOLDEN CHAOS WINDOW is worth 300 points!' },
  { id: 5, act: 2, name: 'Laundry Day', goal: 3, wind: 1.3, guide: 0.7,
    windows: [{ x: 0, y: 6.85, w: 1.6, h: 1.4, room: 'library', pts: 150 }],
    laundry: { y: 7.15, z: 1.45, x0: -3.4, x1: 3.4, n: 7 },
    tip: 'Arc it OVER the swaying laundry. Stronger crosswinds up here!' },
  { id: 6, act: 2, name: 'Barnaby the Alley Cat', goal: 3, wind: -1.1, guide: 0.6,
    windows: [{ x: 0.35, y: 6.7, w: 1.7, h: 1.45, room: 'aquarium', pts: 150 }],
    cat: { speed: 0.55 },
    tip: 'Barnaby swats anything that hits him. Time your shot!' },
  { id: 7, act: 2, name: 'Creaky Shutters', goal: 3, wind: 0.9, guide: 0.55,
    windows: [{ x: -0.3, y: 6.9, w: 1.6, h: 1.5, room: 'kitchen', pts: 150 }],
    shutters: { period: 2.5, max: 0.78 },
    tip: 'The shutters slam every 2.5 seconds. Shoot when they swing open!' },
  { id: 8, act: 2, name: 'The Moving Window Washer', goal: 3, wind: -1.2, guide: 0.5,
    windows: [{ x: 0.2, y: 6.9, w: 1.6, h: 1.4, room: 'tv', pts: 150 }],
    washer: { amp: 1.9, speed: 0.85 },
    tip: 'Curve your swipe to bend the ball around the washer!' },
  { id: 9, act: 3, name: 'Twilight Shift & Gusts', goal: 3, wind: 1.2, gust: 2.1, guide: 0.45,
    windows: [{ x: -0.4, y: 10.3, w: 1.6, h: 1.45, room: 'clocks', pts: 200 }],
    tip: 'Gusty wind changes direction every few seconds. Watch the arrow!' },
  { id: 10, act: 3, name: 'Double Cat & Laundry', goal: 3, wind: -1.4, gust: 1.5, guide: 0.25,
    windows: [{ x: 0.3, y: 10.4, w: 1.7, h: 1.45, room: 'parrot', pts: 200 }],
    laundry: { y: 10.65, z: 1.5, x0: -3.4, x1: 3.4, n: 6 }, cat: { speed: 0.7 },
    tip: 'Laundry AND Barnaby. Minimal aiming aid. Trust your swipe!' },
  { id: 11, act: 3, name: 'Mr. Vance\'s Fan Trap', goal: 3, wind: 1.0, guide: 0.35,
    windows: [{ x: -0.7, y: 10.2, w: 1.6, h: 1.45, room: 'clocks', pts: 200 }],
    fan: { strength: 6.2 },
    tip: 'The fan\'s updraft LIFTS the ball. Aim lower than you think!' },
  { id: 12, act: 3, name: 'BOSS: The Penthouse Vault', goal: 3, wind: 1.2, gust: 1.8, guide: 0.3, boss: true,
    windows: [{ x: 0, y: 10.35, w: 2.0, h: 1.6, room: 'vault', pts: 500 }],
    shutters: { period: 1.9, max: 0.92, steel: true }, cat: { speed: 0.85 },
    tip: 'Land 3 shots past the steel shutters to defeat Mr. Vance!' }
];

// ---------------------------------------------------------------- story
const DIALOGS = {
  1: [['leo', 'Mr. Vance sawed down every hoop in Sunset Valley...'], ['leo', 'No hoops? No problem. Every open window is a three-pointer now!']],
  2: [['leo', 'Mrs. Kowalski is watching her soap opera. Time for a commercial break!']],
  3: [['leo', 'Flower pots on the sill... Grandma Rosa won\'t mind a little mess. Right?']],
  4: [['leo', 'Two windows! The tiny golden one belongs to Mr. Vance\'s grumpiest crony.'], ['leo', 'He\'s asleep. Not for long!']],
  5: [['vance', 'Stop that racket down there! I\'m calling the HOA patrol!'], ['leo', 'Floor 2, here I come. Up the fire escape!']],
  6: [['barnaby', 'Mrrrrow.'], ['leo', 'Barnaby! Nice kitty... please move. PLEASE.']],
  7: [['vance', 'Shutters, ACTIVATE! Let\'s see you time THAT, punk!']],
  8: [['leo', 'Vance hired the Squeaky Clean crew to block me? Bend it around them!']],
  9: [['leo', 'Almost at the penthouse! Watch out for his wind machines and guard cats!']],
  10: [['barnaby', 'MRRROW!'], ['leo', 'Barnaby followed me up here?! And more laundry?!']],
  11: [['vance', 'Behold, my industrial fan! Your little ball will fly to the moon!']],
  12: [['vance', 'You\'ll never get past my automated shutters, punk!'], ['leo', 'Those are OUR hoops in there. Game on, Mr. Vance.']]
};
const FINALE = [['vance', 'My hoops... my silence... my VAULT!'], ['leo', 'Swish! The hoops are back, Sunset Valley!']];
const BOSS_QUIPS = [['vance', 'Lucky shot! Shutters, FASTER!'], ['vance', 'NO! Not my clocks! Barnaby, DO SOMETHING!']];

const FACES = {
  leo: `<svg viewBox="0 0 100 100"><rect width="100" height="100" fill="#ffd34d"/><circle cx="50" cy="50" r="46" fill="#ffb02e"/>
    <path d="M18 100c2-20 14-30 32-30s30 10 32 30z" fill="#3fc4ff" stroke="#1b0f22" stroke-width="3"/><text x="50" y="95" font-family="Impact,Arial Black" font-size="16" text-anchor="middle" fill="#fff" stroke="#1b0f22" stroke-width="1">14</text>
    <ellipse cx="50" cy="50" rx="24" ry="27" fill="#b8754a" stroke="#1b0f22" stroke-width="3"/>
    <path d="M24 42c0-18 12-26 26-26s27 8 27 24c-8-6-20-8-30-8-9 0-17 4-23 10z" fill="#e0204a" stroke="#1b0f22" stroke-width="3"/><path d="M70 30c8 0 16 2 20 6-6 4-14 4-22 2z" fill="#e0204a" stroke="#1b0f22" stroke-width="3"/>
    <circle cx="41" cy="50" r="4" fill="#1b0f22"/><circle cx="60" cy="50" r="4" fill="#1b0f22"/><circle cx="42" cy="49" r="1.3" fill="#fff"/><circle cx="61" cy="49" r="1.3" fill="#fff"/>
    <path d="M35 43l10-2M55 41l10 2" stroke="#1b0f22" stroke-width="3" stroke-linecap="round"/>
    <path d="M38 62c6 7 18 7 24 0" fill="#fff" stroke="#1b0f22" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="36" cy="58" r="1.4" fill="#7a3a1a"/><circle cx="64" cy="58" r="1.4" fill="#7a3a1a"/><circle cx="33" cy="56" r="1.2" fill="#7a3a1a"/>
    <circle cx="84" cy="78" r="13" fill="#e8641c" stroke="#1b0f22" stroke-width="3"/><path d="M71 78h26M84 65v26M75 69c6 5 6 13 0 18M93 69c-6 5-6 13 0 18" stroke="#1b0f22" stroke-width="2" fill="none"/></svg>`,
  vance: `<svg viewBox="0 0 100 100"><rect width="100" height="100" fill="#ff8a9a"/><circle cx="50" cy="50" r="46" fill="#e0204a"/>
    <path d="M14 100c2-22 16-30 36-30s34 8 36 30z" fill="#4a3a5a" stroke="#1b0f22" stroke-width="3"/><path d="M42 74l8 6 8-6-8 10z" fill="#ff3b5c" stroke="#1b0f22" stroke-width="2"/><path d="M38 72l12 8-12 6zM62 72l-12 8 12 6z" fill="#e0204a" stroke="#1b0f22" stroke-width="2"/>
    <ellipse cx="50" cy="48" rx="25" ry="29" fill="#f4cdb0" stroke="#1b0f22" stroke-width="3"/>
    <path d="M25 44c-6-4-6-14 0-16 2 6 4 10 4 16zM75 44c6-4 6-14 0-16-2 6-4 10-4 16z" fill="#fff" stroke="#1b0f22" stroke-width="2"/>
    <circle cx="40" cy="46" r="8" fill="#fff" stroke="#1b0f22" stroke-width="3"/><circle cx="61" cy="46" r="8" fill="#fff" stroke="#1b0f22" stroke-width="3"/><path d="M48 46h5" stroke="#1b0f22" stroke-width="3"/>
    <circle cx="41" cy="47" r="3" fill="#1b0f22"/><circle cx="60" cy="47" r="3" fill="#1b0f22"/>
    <path d="M29 34l18 6M72 34l-18 6" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M29 34l18 6M72 34l-18 6" stroke="#1b0f22" stroke-width="1.5" stroke-linecap="round" fill="none"/>
    <path d="M34 62c6-6 12-4 16-2 4-2 10-4 16 2-4 4-10 4-16 1-6 3-12 3-16-1z" fill="#fff" stroke="#1b0f22" stroke-width="2"/>
    <path d="M42 70c5-3 11-3 16 0" stroke="#1b0f22" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="82" cy="20" r="11" fill="#fff6e0" stroke="#1b0f22" stroke-width="3"/><path d="M82 20V13M82 20l5 3" stroke="#1b0f22" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  barnaby: `<svg viewBox="0 0 100 100"><rect width="100" height="100" fill="#ffe27a"/><circle cx="50" cy="50" r="46" fill="#ffb02e"/>
    <path d="M22 40L28 12 44 30zM78 40L72 12 56 30z" fill="#f29a3b" stroke="#1b0f22" stroke-width="3"/><path d="M27 34l3-14 8 10zM73 34l-3-14-8 10z" fill="#ff8fa8"/>
    <ellipse cx="50" cy="56" rx="32" ry="28" fill="#f29a3b" stroke="#1b0f22" stroke-width="3"/>
    <path d="M44 30l3 8M56 30l-3 8M50 29v9" stroke="#c0641c" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="38" cy="52" rx="8" ry="9" fill="#fff" stroke="#1b0f22" stroke-width="2.5"/><ellipse cx="62" cy="52" rx="8" ry="9" fill="#fff" stroke="#1b0f22" stroke-width="2.5"/>
    <ellipse cx="39" cy="54" rx="3" ry="6" fill="#1b0f22"/><ellipse cx="61" cy="54" rx="3" ry="6" fill="#1b0f22"/><path d="M29 44l14 4M71 44l-14 4" stroke="#1b0f22" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="50" cy="70" rx="14" ry="9" fill="#fff4e0"/><path d="M46 64h8l-4 4z" fill="#ff8fa8" stroke="#1b0f22" stroke-width="1.5"/><path d="M44 72c3 3 6 3 6 0 0 3 3 3 6 0" stroke="#1b0f22" stroke-width="2" fill="none"/>
    <path d="M14 64l22 2M14 72l22-2M86 64l-22 2M86 72l-22-2" stroke="#1b0f22" stroke-width="1.5"/></svg>`
};
const NAMES = { leo: 'LEO "BANKSHOT" MILLER', vance: 'MR. ARTHUR VANCE', barnaby: 'BARNABY' };
const VOICE = { leo: 520, vance: 170, barnaby: 700 };

// ---------------------------------------------------------------- comic intro panels
const INTRO = [
  { cap: 'SUNSET VALLEY', txt: 'Sunset Valley used to be the <em>loudest, happiest</em> basketball neighborhood in the city. Every evening, kids played at the corner court until dark.',
    art: `<svg viewBox="0 0 200 184"><defs><linearGradient id="s1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4f7fd6"/><stop offset=".6" stop-color="#ffb36b"/><stop offset="1" stop-color="#ff7e5f"/></linearGradient></defs><rect width="200" height="184" fill="url(#s1)"/><circle cx="150" cy="104" r="30" fill="#ffe27a"/>
      <path d="M0 120h30v-50h26v50h20v-70h34v70h16v-40h28v40h46v64H0z" fill="#8a3a5a"/><g fill="#ffd890"><rect x="62" y="60" width="8" height="10"/><rect x="88" y="60" width="8" height="10"/><rect x="88" y="80" width="8" height="10"/><rect x="132" y="90" width="8" height="10"/></g>
      <rect y="150" width="200" height="34" fill="#3a3340"/><path d="M0 152h200" stroke="#ffd34d" stroke-width="2" stroke-dasharray="10 8"/>
      <rect x="38" y="96" width="5" height="56" fill="#3a5ad0"/><rect x="26" y="88" width="30" height="20" fill="#fff" stroke="#1b0f22" stroke-width="2"/><ellipse cx="44" cy="110" rx="8" ry="2.5" fill="none" stroke="#ff6a1c" stroke-width="2"/>
      <g fill="#1b0f22"><circle cx="80" cy="128" r="6"/><rect x="75" y="134" width="10" height="16" rx="3"/><circle cx="104" cy="132" r="5"/><rect x="100" y="137" width="9" height="13" rx="3"/><circle cx="124" cy="126" r="6"/><rect x="119" y="132" width="10" height="18" rx="3"/></g>
      <circle cx="58" cy="100" r="6" fill="#e8641c" stroke="#1b0f22" stroke-width="1.5"/><path d="M80 120l-14-14M124 118l-10-10" stroke="#1b0f22" stroke-width="3" stroke-linecap="round"/>
      <text x="150" y="40" font-family="Impact,Arial Black" font-size="20" fill="#fff" stroke="#1b0f22" stroke-width="1.5" transform="rotate(8 150 40)">SWISH!</text></svg>` },
  { cap: 'THEN CAME VANCE...', txt: 'That ended when <em>Mr. Arthur Vance</em>, a retired, ultra-grumpy clockmaker who HATES noise, was elected President of the Sunset Apartments HOA.',
    art: `<svg viewBox="0 0 200 184"><rect width="200" height="184" fill="#ff8a9a"/><g opacity=".25" fill="#fff">${Array.from({ length: 14 }, (_, i) => `<path d="M100 92L${100 + Math.cos(i / 14 * 6.283) * 160} ${92 + Math.sin(i / 14 * 6.283) * 160}L${100 + Math.cos((i + .5) / 14 * 6.283) * 160} ${92 + Math.sin((i + .5) / 14 * 6.283) * 160}z"/>`).join('')}</g>
      <g transform="translate(40 24) scale(1.2)">${'§'}</g>
      <path d="M130 30h60v34h-38l-10 12 2-12h-14z" fill="#fff" stroke="#1b0f22" stroke-width="3"/><text x="160" y="54" font-family="Impact,Arial Black" font-size="18" text-anchor="middle" fill="#e0204a">QUIET!!</text>
      <rect x="18" y="140" width="80" height="26" fill="#ffd34d" stroke="#1b0f22" stroke-width="3" transform="rotate(-4 58 153)"/><text x="58" y="158" font-family="Impact,Arial Black" font-size="13" text-anchor="middle" fill="#1b0f22" transform="rotate(-4 58 153)">HOA PRESIDENT</text></svg>` },
  { cap: 'THE MIDNIGHT RAID', txt: 'In a midnight raid, Mr. Vance <em>sawed down every hoop</em> in the neighborhood and locked all the balls in his <em>penthouse vault</em>.',
    art: `<svg viewBox="0 0 200 184"><rect width="200" height="184" fill="#1d1846"/><circle cx="160" cy="36" r="20" fill="#fff6c0"/><circle cx="168" cy="30" r="18" fill="#1d1846"/>
      <g fill="#fff">${Array.from({ length: 20 }, () => `<circle cx="${Math.random() * 200 | 0}" cy="${Math.random() * 80 | 0}" r="1"/>`).join('')}</g>
      <rect y="150" width="200" height="34" fill="#2a2333"/><rect x="60" y="80" width="8" height="72" fill="#3a5ad0"/>
      <g transform="rotate(-25 64 80)"><rect x="40" y="56" width="56" height="34" fill="#fff" stroke="#1b0f22" stroke-width="3"/><ellipse cx="68" cy="94" rx="14" ry="4" fill="none" stroke="#ff6a1c" stroke-width="3"/></g>
      <path d="M56 104l40-6" stroke="#ccc" stroke-width="6"/><path d="M60 102l4 4 4-4 4 4 4-4 4 4 4-4 4 4" stroke="#1b0f22" stroke-width="1.5" fill="none"/><rect x="94" y="94" width="18" height="10" rx="3" fill="#8a3a1a" stroke="#1b0f22" stroke-width="2"/>
      <circle cx="118" cy="98" r="9" fill="#f4cdb0" stroke="#1b0f22" stroke-width="2"/><rect x="108" y="106" width="20" height="44" rx="6" fill="#4a3a5a" stroke="#1b0f22" stroke-width="2"/>
      <text x="40" y="40" font-family="Impact,Arial Black" font-size="22" fill="#ffd34d" stroke="#1b0f22" stroke-width="1.5" transform="rotate(-10 40 40)">SKRRRT!</text>
      <rect x="138" y="110" width="50" height="40" rx="4" fill="#8a93a3" stroke="#1b0f22" stroke-width="3"/><circle cx="163" cy="130" r="12" fill="#5a6372" stroke="#1b0f22" stroke-width="2"/><circle cx="163" cy="130" r="4" fill="#ffd34d"/></svg>` },
  { cap: 'ENTER: LEO "BANKSHOT" MILLER', txt: 'Leo Miller is a <em>14-year-old streetball prodigy</em> with a worn-out lucky leather ball and unmatched trick-shot precision.',
    art: `<svg viewBox="0 0 200 184"><rect width="200" height="184" fill="#3fc4ff"/><g opacity=".3" fill="#fff">${Array.from({ length: 12 }, (_, i) => `<path d="M100 92L${100 + Math.cos(i / 12 * 6.283) * 160} ${92 + Math.sin(i / 12 * 6.283) * 160}L${100 + Math.cos((i + .5) / 12 * 6.283) * 160} ${92 + Math.sin((i + .5) / 12 * 6.283) * 160}z"/>`).join('')}</g>
      <g transform="translate(46 22) scale(1.08)">${'¶'}</g></svg>` },
  { cap: 'THE MISSION', txt: 'If Mr. Vance takes away the hoops... <em>the neighborhood becomes the court.</em> 12 levels up the Sunset Apartments. Every open window is a hoop. Take back the hoops!',
    art: `<svg viewBox="0 0 200 184"><defs><linearGradient id="s5" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5d2a7a"/><stop offset="1" stop-color="#ff7a4a"/></linearGradient></defs><rect width="200" height="184" fill="url(#s5)"/>
      <rect x="44" y="20" width="112" height="164" fill="#b4533a" stroke="#1b0f22" stroke-width="3"/>
      ${[40, 78, 116].map((y, r) => [60, 92, 124].map((x, c) => `<rect x="${x}" y="${y}" width="18" height="24" fill="${(r + c) % 3 === 0 ? '#ffd890' : '#3a5a8a'}" stroke="#f4ecdc" stroke-width="2"/>`).join('')).join('')}
      <rect x="88" y="24" width="26" height="12" fill="#ffd34d" stroke="#1b0f22" stroke-width="2"/><text x="101" y="33" font-size="8" font-family="Impact" text-anchor="middle">VAULT</text>
      <path d="M30 178C60 120 80 90 101 52" stroke="#fff" stroke-width="3" stroke-dasharray="5 6" fill="none"/><circle cx="101" cy="50" r="8" fill="#e8641c" stroke="#1b0f22" stroke-width="2"/>
      <text x="100" y="172" font-family="Impact,Arial Black" font-size="16" text-anchor="middle" fill="#fff" stroke="#1b0f22" stroke-width="1">FLOOR 1 → PENTHOUSE</text></svg>` }
];
INTRO[1].art = INTRO[1].art.replace('§', FACES.vance.replace('<svg viewBox="0 0 100 100">', '<svg width="100" height="100" viewBox="0 0 100 100">'));
INTRO[3].art = INTRO[3].art.replace('¶', FACES.leo.replace('<svg viewBox="0 0 100 100">', '<svg width="100" height="100" viewBox="0 0 100 100">'));

// ---------------------------------------------------------------- endless "Night Shift" generator
function endlessLevel(n) {
  const act = n < 3 ? 2 : (n % 4 === 3 ? 2 : 3);
  const E = ACT_E[act];
  const d = Math.min(1, n / 18);
  const twin = Math.random() < 0.3;
  const rooms = ['kitchen', 'tv', 'parrot', 'library', 'aquarium', 'clocks'];
  const ww = lerp(1.8, 1.25, d) + rand(-0.1, 0.15), wh = lerp(1.6, 1.2, d);
  const wy = E + rand(1.4, 2.2), wx = rand(-1.2, 1.2) * (twin ? 0.4 : 1);
  const windows = twin
    ? [{ x: -1.4, y: wy, w: 1.5, h: 1.35, room: pick(rooms), pts: 150 }, { x: 1.55, y: wy + 0.3, w: 0.85, h: 1.2, room: 'sleeper', pts: 400, golden: true }]
    : [{ x: wx, y: wy, w: ww, h: wh, room: pick(rooms), pts: 150 + n * 10, pots: Math.random() < 0.3 ? 2 : 0 }];
  const cfg = { id: 0, act, night: true, endless: true, name: 'Night Shift #' + (n + 1), goal: 1, wind: rand(-1, 1) * lerp(0.4, 2.2, d), gust: Math.random() < d ? lerp(1, 2.4, d) : 0, guide: Math.max(0.2, 0.75 - n * 0.04), windows };
  const haz = ['cat', 'shutters', 'washer', 'laundry', 'fan'];
  const count = n < 2 ? 0 : n < 6 ? 1 : 2;
  const chosen = [];
  while (chosen.length < count) { const h = pick(haz); if (!chosen.includes(h) && !(twin && (h === 'washer' || h === 'fan'))) chosen.push(h); }
  if (chosen.includes('cat')) cfg.cat = { speed: lerp(0.5, 0.9, d) };
  if (chosen.includes('shutters')) cfg.shutters = { period: lerp(2.6, 1.8, d), max: lerp(0.7, 0.9, d), steel: Math.random() < 0.4, win: 0 };
  if (chosen.includes('washer')) cfg.washer = { amp: 1.9, speed: lerp(0.7, 1.2, d) };
  if (chosen.includes('laundry')) cfg.laundry = { y: wy + 0.3, z: 1.45, x0: -3.4, x1: 3.4, n: 6 };
  if (chosen.includes('fan') && windows[0].x < 1) cfg.fan = { strength: lerp(4, 6.5, d) };
  return cfg;
}

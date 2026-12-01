'use strict';

/* =========================================================
   Letter groups and word pools
   ========================================================= */
const ROW_TOP = 'qwertyuiop';
const ROW_HOME = 'asdfghjkl';
const ROW_BOTTOM = 'zxcvbnm';
const HAND_LEFT = 'qwertasdfgzxcvb';
const HAND_RIGHT = 'yuiophjklnm';

const uniq = a => [...new Set(a)];
const ALL_WORDS = uniq([...COMMON_WORDS, ...EXTRA_WORDS]);
const TOP1000 = uniq(COMMON_WORDS);
const TOP200 = TOP1000.slice(0, 200);

const onlyLetters = (w, set) => [...w].every(c => set.includes(c));
const hits = (w, set) => [...w].filter(c => set.includes(c)).length;
const alternates = w => {
  for (let i = 1; i < w.length; i++) {
    if (HAND_LEFT.includes(w[i]) === HAND_LEFT.includes(w[i - 1])) return false;
  }
  return w.length >= 3;
};

/* Pools for Free practice */
const POOL_DEFS = {
  home:        { fn: () => ALL_WORDS.filter(w => w.length > 1 && onlyLetters(w, ROW_HOME)) },
  top:         { fn: () => ALL_WORDS.filter(w => w.length > 1 && onlyLetters(w, ROW_TOP)) },
  bottom:      { fn: () => ALL_WORDS.filter(w => hits(w, ROW_BOTTOM) >= 2) },
  left:        { fn: () => ALL_WORDS.filter(w => w.length > 1 && onlyLetters(w, HAND_LEFT)) },
  right:       { fn: () => ALL_WORDS.filter(w => w.length > 1 && onlyLetters(w, HAND_RIGHT)) },
  alt:         { fn: () => ALL_WORDS.filter(alternates) },
  leftHome:    { fn: () => ALL_WORDS.filter(w => w.length > 1 && onlyLetters(w, 'asdfg')) },
  leftTop:     { fn: () => ALL_WORDS.filter(w => w.length > 1 && onlyLetters(w, 'qwertasdfg') && hits(w, 'qwert') > 0) },
  leftBottom:  { fn: () => ALL_WORDS.filter(w => w.length > 1 && onlyLetters(w, HAND_LEFT) && hits(w, 'zxcvb') > 0) },
  rightTop:    { fn: () => ALL_WORDS.filter(w => w.length > 1 && onlyLetters(w, 'yuiophjkl')) },
  rightBottom: { fn: () => ALL_WORDS.filter(w => w.length > 1 && onlyLetters(w, HAND_RIGHT) && hits(w, 'nm') > 0) },
  top200:      { fn: () => TOP200 },
  top1000:     { fn: () => TOP1000 },
};

/* Random letter groups ("fdsa", "kjjl"): about half the letters come from
   the focus keys, the rest from every allowed key. */
const pickChar = s => s[Math.floor(Math.random() * s.length)];
function makeGroup(all, focus, weak) {
  const len = 2 + Math.floor(Math.random() * 4); // 2 to 5 letters
  let g = '';
  for (let j = 0; j < len; j++) {
    const r = Math.random();
    g += pickChar(focus && r < 0.4 ? focus : weak && r < 0.6 ? weak : all);
  }
  return g;
}
const KEY_DRILLS = {
  kLeftHome:    { all: 'asdfg', focus: '' },
  kLeftTop:     { all: 'qwertasdfg', focus: 'qwert' },
  kLeftBottom:  { all: 'asdfgzxcvb', focus: 'zxcvb' },
  kLeft:        { all: HAND_LEFT, focus: '' },
  kRightHome:   { all: 'hjkl', focus: '' },
  kRightTop:    { all: 'yuiophjkl', focus: 'yuiop' },
  kRightBottom: { all: 'nmhjkl', focus: 'nm' },
  kRight:       { all: HAND_RIGHT, focus: '' },
};
Object.entries(KEY_DRILLS).forEach(([name, k]) => {
  POOL_DEFS[name] = { gen: true, fn: () => Array.from({ length: 300 }, () => makeGroup(k.all, k.focus, '')) };
});

const poolCache = {};
function getPool(name) {
  if (name === 'weak') return weakPool();
  const def = POOL_DEFS[name] || POOL_DEFS.top200;
  if (def.gen) return def.fn();
  if (!poolCache[name]) poolCache[name] = def.fn();
  return poolCache[name];
}

/* =========================================================
   Course: the order keys unlock in
   ========================================================= */
const LEFT_ORDER = 'fdsagrewtqvcbxz'.split('');
const RIGHT_ORDER = 'jklhuioynmp'.split('');
const ORDER = [...LEFT_ORDER, ...RIGHT_ORDER];
const KB_LETTERS = 'qwertyuiopasdfghjklzxcvbnm'.split('');
const LEFT_START = 5;   // f d s a g
const RIGHT_START = 4;  // j k l h
const PHASES = { left: 'Left hand', right: 'Right hand', both: 'Both hands' };
const MASTER_ACC = 0.95;
const MIN_SAMPLES = 50; // presses of a key before it can count as learned
const RECENT = 30;      // accuracy is judged over this many most recent presses
const LINE_ITEMS = 10;

/* =========================================================
   Persistence
   ========================================================= */
const STORE_KEY = 'tenfold.v1';
const freshLearn = (target = 25, goalMin = 15) => ({ phase: 'left', u: LEFT_START, target, goalMin, punct: false, newest: null, done: {} });
const freshState = () => ({
  history: [],
  keys: {},
  baseline: null,
  daily: { date: null, ms: 0, goalDone: false },
  streak: { count: 0, last: null },
  milestones: {},
  // bi:   letter pairs ("sa", "a " = a then Space): n tries, e recent error rate
  // conf: mix-ups ("a>s" = wanted A, pressed S), fading counts
  mistakes: { bi: {}, conf: {} },
  learn: freshLearn(),
  settings: { mode: 'learn', pool: 'top200', len: 't30', punct: false, kb: true, heat: false, locale: 'us', board: 'std60' },
});
function normalize(s) {
  const f = freshState();
  const out = { ...f, ...s, settings: { ...f.settings, ...(s.settings || {}) }, learn: { ...f.learn, ...(s.learn || {}) } };
  if (!['learn', 'practice', 'baseline'].includes(out.settings.mode)) out.settings.mode = 'learn';
  delete out.progress; // tier progress from earlier versions
  return out;
}
let S = load();
function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch (e) { /* storage blocked or corrupt: start fresh */ }
  return freshState();
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { /* ignore */ }
}

/* =========================================================
   Keyboard model: a layout (which character sits on which key) plus a
   physical shape (60%, 65%, Alice). Letters sit in the same place in every
   layout here, so practice words and letter stats stay the same; layouts
   differ in punctuation, the extra ISO key and the Enter shape.
   ========================================================= */
const LOCALES = {
  us: {
    name: 'English (US, ANSI)', iso: false,
    num: [['`', '~'], ['1', '!'], ['2', '@'], ['3', '#'], ['4', '$'], ['5', '%'], ['6', '^'], ['7', '&'], ['8', '*'], ['9', '('], ['0', ')'], ['-', '_'], ['=', '+']],
    top: [['[', '{'], [']', '}'], ['\\', '|']],
    home: [[';', ':'], ["'", '"']],
    bottom: [[',', '<'], ['.', '>'], ['/', '?']],
  },
  uk: {
    name: 'English (UK, ISO)', iso: true,
    num: [['`', '¬'], ['1', '!'], ['2', '"'], ['3', '£'], ['4', '$'], ['5', '%'], ['6', '^'], ['7', '&'], ['8', '*'], ['9', '('], ['0', ')'], ['-', '_'], ['=', '+']],
    top: [['[', '{'], [']', '}']],
    home: [[';', ':'], ["'", '@'], ['#', '~']],
    extra: ['\\', '|'],
    bottom: [[',', '<'], ['.', '>'], ['/', '?']],
  },
  dk: {
    name: 'Danish (ISO)', iso: true,
    num: [['½', '§'], ['1', '!'], ['2', '"'], ['3', '#'], ['4', '¤'], ['5', '%'], ['6', '&'], ['7', '/'], ['8', '('], ['9', ')'], ['0', '='], ['+', '?'], ['´', '`']],
    top: [['å', 'Å'], ['¨', '^']],
    home: [['æ', 'Æ'], ['ø', 'Ø'], ["'", '*']],
    extra: ['<', '>'],
    bottom: [[',', ';'], ['.', ':'], ['-', '_']],
  },
};
const BOARDS = { std60: 'Standard 60%', std65: 'Standard 65% (arrows)', alice: 'Alice 65% (split)' };
const FINGER_NAME = {
  lp: 'left pinky', lr: 'left ring finger', lm: 'left middle finger', li: 'left index finger',
  ri: 'right index finger', rm: 'right middle finger', rr: 'right ring finger', rp: 'right pinky', th: 'thumb',
};
// fingers by position along each row of character keys
const ROW_FINGERS = {
  num:    ['lp', 'lp', 'lr', 'lm', 'li', 'li', 'ri', 'ri', 'rm', 'rr', 'rp', 'rp', 'rp'],
  top:    ['lp', 'lr', 'lm', 'li', 'li', 'ri', 'ri', 'rm', 'rr', 'rp', 'rp', 'rp', 'rp'],
  home:   ['lp', 'lr', 'lm', 'li', 'li', 'ri', 'ri', 'rm', 'rr', 'rp', 'rp', 'rp'],
  bottom: ['lp', 'lr', 'lm', 'li', 'li', 'ri', 'ri', 'rm', 'rr', 'rp'],
};
let FINGER_OF = {}, CHAR_KEY = {}, KEY_POS = {}, HOME_OF = {};

const ck = (pair, finger) => ({ id: pair[0], label: pair[0], shift: pair[1], finger });
const mk = (id, label, w, finger = 'th') => ({ id, label, w, finger, mod: true });
const gap = w => ({ spacer: true, w });
/* The four character rows plus modifiers, for a given layout */
function keyRows(L, alice) {
  const fingers = (name, keys) => keys.map((pair, i) => ck(pair, ROW_FINGERS[name][i] || 'rp'));
  const num = fingers('num', L.num);
  if (alice) num[6].finger = 'li'; // on an Alice board 6 sits on the left half
  const top = fingers('top', [...'qwertyuiop'].map(c => [c, c.toUpperCase()]).concat(L.top));
  const home = fingers('home', [...'asdfghjkl'].map(c => [c, c.toUpperCase()]).concat(L.home));
  const bottom = fingers('bottom', [...'zxcvbnm'].map(c => [c, c.toUpperCase()]).concat(L.bottom));
  const extra = L.iso ? [ck(L.extra, 'lp')] : [];
  return { num, top, home, bottom, extra };
}
/* Returns halves -> rows -> keys */
function buildModel(locale, board) {
  const L = LOCALES[locale] || LOCALES.us;
  const alice = board === 'alice';
  const k = keyRows(L, alice);
  const iso = L.iso;
  const wide = board === 'std65';
  let halves;
  if (!alice) {
    const topEnd = iso ? [mk('Enter', 'Enter', 1.5, 'rp')] : [];
    if (!iso) k.top[k.top.length - 1].w = 1.5; // ANSI backslash key
    const rows = [
      [...k.num, mk('Backspace', 'Backspace', 2, 'rp'), ...(wide ? [mk('Del', 'Del', 1)] : [])],
      [mk('Tab', 'Tab', 1.5, 'lp'), ...k.top, ...topEnd, ...(wide ? [mk('PgUp', 'PgUp', 1)] : [])],
      [mk('Caps', 'Caps', 1.75, 'lp'), ...k.home, iso ? mk('Enter2', '', 1.25, 'rp') : mk('Enter', 'Enter', 2.25, 'rp'), ...(wide ? [mk('PgDn', 'PgDn', 1)] : [])],
      [mk('ShiftL', 'Shift', iso ? 1.25 : 2.25, 'lp'), ...k.extra, ...k.bottom, mk('ShiftR', 'Shift', wide ? 1.75 : 2.75, 'rp'), ...(wide ? [mk('Up', '↑', 1), mk('End', 'End', 1)] : [])],
      wide
        ? [mk('CtrlL', 'Ctrl', 1.25), mk('Meta', '', 1.25), mk('AltL', 'Alt', 1.25), mk('Space', '', 6.25), mk('AltR', 'Alt', 1), mk('Fn', 'Fn', 1), mk('CtrlR', 'Ctrl', 1), mk('Left', '←', 1), mk('Down', '↓', 1), mk('Right', '→', 1)]
        : [mk('CtrlL', 'Ctrl', 1.25), mk('Meta', '', 1.25), mk('AltL', 'Alt', 1.25), mk('Space', '', 6.25), mk('AltR', 'Alt', 1.25), mk('Fn', '', 1.25), mk('Menu', '', 1.25), mk('CtrlR', 'Ctrl', 1.25)],
    ];
    halves = [rows];
  } else {
    // split between 6|7, T|Y, G|H, B|N; right-half rows are shifted to keep the stagger
    const shiftL = iso ? 1.25 : 2.25;
    const left = [
      k.num.slice(0, 7),
      [mk('Tab', 'Tab', 1.5, 'lp'), ...k.top.slice(0, 5)],
      [mk('Caps', 'Caps', 1.75, 'lp'), ...k.home.slice(0, 5)],
      [mk('ShiftL', 'Shift', shiftL, 'lp'), ...k.extra, ...k.bottom.slice(0, 5)],
      [mk('CtrlL', 'Ctrl', 1.25), mk('AltL', 'Alt', 1.25), mk('Space', '', 2.75)],
    ];
    if (!iso) k.top[k.top.length - 1].w = 1.5;
    // Alice boards have a second B on the right half, just left of N
    const b2 = { id: 'b2', label: 'b', finger: 'ri', dup: true };
    const starts = [7, 6.5, 6.75, shiftL + (iso ? 1 : 0) + 4]; // where right-half rows begin on a staggered board
    const min = Math.min(...starts);
    const right = [
      [gap(starts[0] - min), ...k.num.slice(7), mk('Backspace', 'Backspace', 2, 'rp')],
      [gap(starts[1] - min), ...k.top.slice(5), ...(iso ? [mk('Enter', 'Enter', 1.5, 'rp')] : [])],
      [gap(starts[2] - min), ...k.home.slice(5), iso ? mk('Enter2', '', 1.25, 'rp') : mk('Enter', 'Enter', 2.25, 'rp')],
      [gap(starts[3] - min), b2, ...k.bottom.slice(5), mk('ShiftR', 'Shift', 2.75, 'rp')],
      [gap(0.5), mk('SpaceR', '', 2.25), mk('AltR', 'Alt', 1.25), mk('CtrlR', 'Ctrl', 1.25)],
    ];
    halves = [left, right];
  }
  // derived lookups
  FINGER_OF = {}; CHAR_KEY = { ' ': { key: 'Space', shift: false } }; KEY_POS = {};
  halves.flat(2).forEach(key => {
    if (key.spacer) return;
    FINGER_OF[key.id] = key.finger;
    if (key.mod || key.dup) return; // the second B types the same letter as the first
    CHAR_KEY[key.id] = { key: key.id, shift: false };
    if (key.shift && !CHAR_KEY[key.shift]) CHAR_KEY[key.shift] = { key: key.id, shift: true };
  });
  // positions on a plain staggered board, used for "up and to the left of F" style tips
  const plain = keyRows(L, false);
  [[1.5, plain.top], [1.75, plain.home], [(iso ? 1.25 : 2.25), [...plain.extra, ...plain.bottom]], [0, plain.num]].forEach(([x0, row], idx) => {
    const r = [1, 2, 3, 0][idx];
    row.forEach((key, i) => { KEY_POS[key.id] = { r, x: x0 + i + 0.5 }; });
  });
  HOME_OF = { lp: 'a', lr: 's', lm: 'd', li: 'f', ri: 'j', rm: 'k', rr: 'l', rp: L.home[0][0] };
  return halves;
}

const $ = id => document.getElementById(id);
const escapeHtml = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let keyEls = {};
function buildKeyboard() {
  const halves = buildModel(S.settings.locale, S.settings.board);
  const kb = $('keyboard');
  kb.innerHTML = '';
  kb.classList.toggle('split', halves.length > 1);
  keyEls = {};
  halves.forEach((rows, hi) => {
    const half = document.createElement('div');
    half.className = 'kb-half' + (halves.length > 1 ? (hi ? ' r' : ' l') : '');
    rows.forEach(row => {
      const r = document.createElement('div');
      r.className = 'kb-row';
      row.forEach(k => {
        const el = document.createElement('div');
        if (k.spacer) {
          if (k.w > 0) { el.className = 'key spacer'; el.style.setProperty('--w', k.w); r.appendChild(el); }
          return;
        }
        el.className = 'key' + (k.mod ? ' mod' : '') + (k.id === 'f' || k.id === 'j' ? ' bump' : '');
        el.style.setProperty('--w', k.w || 1);
        el.style.setProperty('--fc', `var(--f-${k.finger || 'th'})`);
        el.innerHTML = `<span>${escapeHtml(k.label)}</span><span class="pct"></span>`;
        keyEls[k.id] = el;
        r.appendChild(el);
      });
      half.appendChild(r);
    });
    kb.appendChild(half);
  });
}

let nextKeyEls = [];
function showNextKey(ch) {
  nextKeyEls.forEach(el => el.classList.remove('next'));
  nextKeyEls = [];
  const hint = $('fingerHint');
  const info = ch == null ? null : CHAR_KEY[ch];
  if (!info) { hint.textContent = ''; return; }
  const f = FINGER_OF[info.key];
  nextKeyEls = [keyEls[info.key]];
  if (ch === ' ' && keyEls.SpaceR) nextKeyEls.push(keyEls.SpaceR); // split board: either spacebar
  const twinB = info.key === 'b' && keyEls.b2;                      // Alice: B on both halves
  if (twinB) nextKeyEls.push(keyEls.b2);
  let txt = `<b>${ch === ' ' ? 'Space' : escapeHtml(ch)}</b> with your ${FINGER_NAME[f]}`;
  if (twinB) txt += ', or your right index finger on the right-half B';
  if (info.shift) {
    const shiftId = f[0] === 'l' ? 'ShiftR' : 'ShiftL';
    nextKeyEls.push(keyEls[shiftId]);
    txt += `, holding ${shiftId === 'ShiftR' ? 'right' : 'left'} Shift`;
  }
  hint.innerHTML = txt;
  nextKeyEls.forEach(el => el && el.classList.add('next'));
}
function flashKey(ch, ok) {
  const info = CHAR_KEY[ch];
  if (!info) return;
  const cls = ok ? 'hit-ok' : 'hit-no';
  [keyEls[info.key], keyEls[info.key + '2'], info.key === 'Space' ? keyEls.SpaceR : null].forEach(el => {
    if (!el) return;
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), 130);
  });
}
function paintHeat() {
  $('keyboard').classList.toggle('heat', S.settings.heat);
  Object.entries(keyEls).forEach(([id, el]) => {
    const st = S.keys[id === 'b2' ? 'b' : id];
    const pct = el.querySelector('.pct');
    if (!S.settings.heat || !st || st.h < 5) { el.style.removeProperty('--heat'); if (pct) pct.textContent = ''; return; }
    const acc = 1 - st.m / st.h;
    const t = Math.max(0, Math.min(1, (acc - 0.85) / 0.15));
    el.style.setProperty('--heat', `hsl(${Math.round(t * 140)} 40% ${30 + t * 8}%)`);
    if (pct) pct.textContent = Math.round(acc * 100);
  });
}

/* =========================================================
   Key statistics and mastery
   h/m: lifetime presses and first-try misses
   a:   recent first-try accuracy (moving average, used before r fills up)
   r:   the last 30 presses, "1" = right first try, "0" = missed
   ms:  recent time to reach the key (moving average)
   n:   presses counted toward mastery
   ========================================================= */
let lastKeyT = 0;
function keyStat(id) {
  const st = S.keys[id] || (S.keys[id] = { h: 0, m: 0, ms: 0, a: 1, n: 0, r: '' });
  if (st.a == null) { st.a = st.h ? 1 - st.m / st.h : 1; st.n = Math.min(st.h, MIN_SAMPLES); }
  return st;
}
function recordKey(expected, ok) {
  if (expected == null) return;
  const c = expected.toLowerCase();
  const st = keyStat(CHAR_KEY[c] ? CHAR_KEY[c].key : c);
  st.h++;
  st.n++;
  if (!ok) st.m++;
  st.a = st.a * 0.92 + (ok ? 0.08 : 0);
  st.r = ((st.r || '') + (ok ? '1' : '0')).slice(-RECENT);
  const now = performance.now();
  const dt = now - lastKeyT;
  lastKeyT = now;
  if (ok && dt > 20 && dt < 2000) st.ms = st.ms ? st.ms * 0.9 + dt * 0.1 : dt;
}
/* Letter pairs and mix-ups. A pair is the character before plus the one
   wanted, so "sa" is the move from S to A and "a " is A then Space. */
function recordMistakeData(pos, w, exp, ok, got) {
  const prev = pos > 0 ? w[pos - 1] : ' ';
  const bg = (prev + exp).toLowerCase();
  if (/^[a-z ][a-z ]$/.test(bg) && bg !== '  ') {
    const b = S.mistakes.bi[bg] || (S.mistakes.bi[bg] = { n: 0, e: 0 });
    b.n++;
    b.e = b.e * 0.88 + (ok ? 0 : 0.12);
  }
  if (!ok && got && /^[a-z ]$/i.test(exp) && /^[a-z ]$/i.test(got)) {
    const p = exp.toLowerCase() + '>' + got.toLowerCase();
    S.mistakes.conf[p] = (S.mistakes.conf[p] || 0) + 1;
  }
}
function fadeMistakes() {
  const c = S.mistakes.conf;
  Object.keys(c).forEach(p => { c[p] *= 0.95; if (c[p] < 0.5) delete c[p]; });
}
const inSet = (s, set) => [...s].every(ch => ch === ' ' || set.includes(ch));
function weakBigrams(set, n = 3) {
  return Object.entries(S.mistakes.bi)
    .filter(([bg, b]) => b.n >= 4 && b.e >= 0.06 && inSet(bg, set))
    .sort((x, y) => y[1].e - x[1].e).slice(0, n).map(([bg]) => bg);
}
function topConfusions(set, n = 2) {
  return Object.entries(S.mistakes.conf)
    .filter(([p, v]) => v >= 2 && p[0] !== ' ' && p[2] !== ' ' && set.includes(p[0]) && set.includes(p[2]))
    .sort((x, y) => y[1] - x[1]).slice(0, n).map(([p]) => [p[0], p[2]]);
}

const targetMs = () => 12000 / S.learn.target; // ms per key at the target wpm
const keySpeed = c => (S.keys[c] && S.keys[c].ms ? 12000 / S.keys[c].ms : 0);
/* Accuracy over the last 30 presses (falls back to the moving average
   for keys saved before the 30-press record existed) */
function recentAcc(st) {
  if (st.r && st.r.length >= 10) return st.r.split('').filter(x => x === '1').length / st.r.length;
  return st.a != null ? st.a : 1 - st.m / Math.max(1, st.h);
}
const recentHits = st => (st.r ? st.r.split('').filter(x => x === '1').length : 0);
/* 0..1, where 1 means the key is learned: at least 50 presses, a full
   record of the last 30 with 95% or better (at most one miss), and the
   target speed. The bar shows whichever of the three is furthest behind. */
function keyProgress(c) {
  const st = S.keys[c];
  if (!st || !st.ms) return 0;
  const n = st.n != null ? st.n : st.h;
  const acc = Math.min(1, recentAcc(st) / MASTER_ACC);
  const spd = Math.min(1, targetMs() / st.ms);
  const p = Math.min(acc, spd, n / MIN_SAMPLES);
  // never "learned" until the full 30-press record exists
  return (st.r || '').length < RECENT ? Math.min(p, 0.99) : p;
}
function keyDetail(c) {
  const st = S.keys[c];
  if (!st || !st.ms) return 'Not typed yet';
  const n = st.n != null ? st.n : st.h;
  const r = st.r || '';
  const last = r.length ? `last ${r.length}: ${recentHits(st)} right (${Math.round(recentAcc(st) * 100)}%)` : `${Math.round(recentAcc(st) * 100)}% accuracy`;
  return `${Math.min(n, MIN_SAMPLES)}/${MIN_SAMPLES} presses, ${last}, ${Math.round(keySpeed(c))} of ${S.learn.target} wpm`;
}
/* A key counts as learned once it has reached target at least once.
   It can still come back as a focus key if it slips later. */
const atTarget = c => !!S.learn.done[c];
function weakKeys(n) {
  const list = Object.entries(S.keys).filter(([c, s]) => s.h >= 15 && /^[a-z]$/.test(c));
  if (!list.length) return [];
  const avgMs = list.reduce((a, [, s]) => a + (s.ms || 0), 0) / list.length || 1;
  return list.map(([c, s]) => {
    const err = s.m / s.h;
    const slow = (s.ms || avgMs) / avgMs;
    return { c, err, ms: s.ms, score: err * 12 + slow };
  }).sort((a, b) => b.score - a.score).slice(0, n);
}
function weakPool() {
  const weak = weakKeys(5).map(k => k.c).join('');
  if (weak.length < 2) return TOP200;
  return ALL_WORDS.filter(w => hits(w, weak) > 0).flatMap(w => Array(Math.min(3, hits(w, weak))).fill(w));
}

/* =========================================================
   Course state
   ========================================================= */
function activeKeys() {
  const L = S.learn;
  if (L.phase === 'left') return ORDER.slice(0, L.u);
  if (L.phase === 'right') return ORDER.slice(LEFT_ORDER.length, L.u);
  return ORDER.slice();
}
/* Weakness ranks keys by recent errors and hesitation, with no cap at the
   target, so a key at 96% still counts as weaker than one at 100%. */
function weaknessMap(A) {
  const times = A.map(k => S.keys[k] && S.keys[k].ms).filter(Boolean);
  const mean = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 1;
  const m = {};
  A.forEach(c => {
    const st = S.keys[c];
    if (!st || !st.ms || (st.n != null && st.n < 5)) { m[c] = 1.5; return; } // barely typed: treat as weak
    m[c] = (1 - recentAcc(st)) * 10 + st.ms / mean;
  });
  return m;
}
function focusKey(A) {
  const L = S.learn;
  if (L.newest && A.includes(L.newest) && !atTarget(L.newest)) return L.newest;
  return weakestIn(A, 1)[0];
}
function weakestIn(A, n) {
  const m = weaknessMap(A);
  return A.slice().sort((x, y) => m[y] - m[x]).slice(0, n);
}
const newKeyMsg = k => `New key: ${k.toUpperCase()}. Type it with your ${FINGER_NAME[FINGER_OF[k]]}.`;
function unlockNext() {
  const L = S.learn;
  if (L.phase === 'left') {
    if (L.u < LEFT_ORDER.length) { const k = ORDER[L.u++]; L.newest = k; return newKeyMsg(k); }
    L.phase = 'right'; L.u = LEFT_ORDER.length + RIGHT_START; L.newest = null;
    return 'Left hand done. The right hand starts now with J K L H.';
  }
  if (L.phase === 'right') {
    if (L.u < ORDER.length) { const k = ORDER[L.u++]; L.newest = k; return newKeyMsg(k); }
    L.phase = 'both'; L.newest = null;
    return 'Right hand done. From now on you type real words with both hands.';
  }
  if (!L.punct) { L.punct = true; return 'Every key is at target. Capitals and punctuation now show up in your lines.'; }
  return null;
}
function checkUnlock() {
  const A = activeKeys();
  A.forEach(c => { if (keyProgress(c) >= 1 && !S.learn.done[c]) S.learn.done[c] = true; });
  if (!A.every(atTarget)) return false;
  const msg = unlockNext();
  if (msg) toast(msg, 5000);
  return !!msg;
}

/* =========================================================
   Daily session: four blocks spread over the daily goal
   ========================================================= */
const BLOCKS = [
  { id: 'warmup', name: 'Warm-up', share: 0.13, how: 'easy lines on keys you already know' },
  { id: 'focus', name: 'Focus', share: 0.40, how: 'your newest and weakest keys' },
  { id: 'speed', name: 'Speed', share: 0.27, how: 'stay ahead of the yellow pace marker' },
  { id: 'real', name: 'Real text', share: 0.20, how: 'whole words at a steady rhythm' },
];
const EXTRA_BLOCK = { id: 'extra', name: 'Extra practice', share: 0, how: 'goal done, so this is a bonus on your weakest keys' };
const pad2 = n => String(n).padStart(2, '0');
const localDate = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const goalMs = () => S.learn.goalMin * 60000;
const todayMs = () => (S.daily.date === localDate() ? S.daily.ms : 0);
function currentBlock(extra = 0) {
  const f = (todayMs() + extra) / goalMs();
  let edge = 0;
  for (const b of BLOCKS) { edge += b.share; if (f < edge) return b; }
  return EXTRA_BLOCK;
}
function addDaily(ms) {
  const today = localDate();
  if (S.daily.date !== today) S.daily = { date: today, ms: 0, goalDone: false };
  S.daily.ms += ms;
  if (!S.daily.goalDone && S.daily.ms >= goalMs()) {
    S.daily.goalDone = true;
    const yesterday = localDate(Date.now() - 86400000);
    S.streak.count = S.streak.last === yesterday ? S.streak.count + 1 : S.streak.last === today ? S.streak.count : 1;
    S.streak.last = today;
    toast(`Daily goal done. Streak: ${S.streak.count} ${S.streak.count === 1 ? 'day' : 'days'}. Keep going if you like; it all counts.`, 6000);
  }
}
const streakNow = () => (S.streak.last === localDate() || S.streak.last === localDate(Date.now() - 86400000) ? S.streak.count : 0);

/* =========================================================
   Speed milestones: rolling average of real typing with both hands
   ========================================================= */
const MILESTONES = [10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 175, 190, 200];
const MILE_WINDOW = 20, MILE_MIN = 10, MILE_ACC = 92;
const qualifies = h => (h.src === 'learn' && h.pool === 'both') || ((h.src === 'practice' || h.src === 'baseline') && !/^k[A-Z]|^left|^right|^home$|^top$|^bottom$/.test(h.pool || ''));
function rolling() {
  const q = S.history.filter(qualifies).slice(-MILE_WINDOW);
  if (q.length < MILE_MIN) return null;
  return { wpm: avg(q.map(h => h.wpm)), acc: avg(q.map(h => h.acc)), n: q.length };
}
function checkMilestones() {
  const r = rolling();
  if (!r || r.acc < MILE_ACC) return;
  const fresh = MILESTONES.filter(m => r.wpm >= m && !S.milestones[m]);
  fresh.forEach(m => { S.milestones[m] = Date.now(); });
  if (fresh.length) toast(`Milestone: your average is now over ${fresh[fresh.length - 1]} wpm`, 6000);
}
const nextMilestone = () => MILESTONES.find(m => !S.milestones[m]);

/* =========================================================
   Line generator: newest and weakest keys first, missed words come back
   ========================================================= */
const wordCache = {};
function wordsFor(A) {
  const key = A.slice().sort().join('');
  if (!wordCache[key]) wordCache[key] = ALL_WORDS.filter(w => w.length > 1 && onlyLetters(w, key));
  return wordCache[key];
}
let recycle = []; // [{ w, left }]
function addRecycle(w) {
  const bare = w.replace(/[^A-Za-z]/g, '').toLowerCase();
  if (bare.length < 2 || recycle.some(r => r.w === bare)) return;
  recycle.push({ w: bare, left: 3 });
  if (recycle.length > 12) recycle.shift();
}
/* What a line should train: the focus key, weak keys, weak letter pairs and
   mix-ups. Every block uses them; the focus block at full strength. */
function lineTargets(A, block) {
  const set = A.join('');
  const strength = block === 'focus' || block === 'extra' ? 1 : 0.5;
  return {
    focus: focusKey(A),
    weak: weakestIn(A, 3).join(''),
    bi: weakBigrams(set, 3),
    conf: topConfusions(set, 2),
    strength,
  };
}
function wordBonus(w, t) {
  let b = 0;
  if (t.focus && w.includes(t.focus)) b += 4;
  if (t.weak && hits(w, t.weak)) b += 1;
  const padded = ' ' + w + ' ';
  t.bi.forEach(bg => { if (padded.includes(bg)) b += 4; });
  // both keys of a mix-up next to each other ("fd", "df") trains telling them apart
  t.conf.forEach(([a, c]) => {
    if (w.includes(a + c) || w.includes(c + a)) b += 6;
    else if (w.includes(a) && w.includes(c)) b += 3;
  });
  return b * t.strength;
}
/* Letter groups aimed at a mix-up: "dfdf", "fdd", "dfdf" plus a neighbour */
function mixGroup([a, c], set) {
  const len = 3 + Math.floor(Math.random() * 3);
  let g = '';
  for (let i = 0; i < len; i++) g += Math.random() < 0.85 ? (Math.random() < 0.5 ? a : c) : pickChar(set);
  if (!g.includes(a)) g = a + g.slice(1);
  if (!g.includes(c)) g = g.slice(0, -1) + c;
  return g;
}
function bigramGroup(bg, set) {
  const core = bg.trim();
  const g = makeGroup(set, '', '');
  if (bg[0] === ' ') return core + g.slice(0, 3);   // pair starts a word
  if (bg[1] === ' ') return g.slice(0, 3) + core;   // pair ends a word
  const at = Math.floor(Math.random() * (g.length + 1));
  return g.slice(0, at) + core + g.slice(at);
}
function makeLine() {
  const L = S.learn;
  const block = T.block || currentBlock().id;
  let A = activeKeys();
  // warm-up and speed lines stick to keys you have already learned
  if (block === 'warmup' || block === 'speed') {
    const known = A.filter(atTarget);
    if (known.length >= 3) A = known;
  }
  const set = A.join('');
  const t = lineTargets(A, block);
  let words = wordsFor(A);
  if (L.phase === 'both' && (block === 'warmup' || block === 'real')) words = TOP200;
  const wordShare = L.phase === 'both' ? 1 : words.length >= 12 ? (block === 'real' ? 0.9 : 0.6) : 0;
  // weights once per line, then sample
  const weights = words.map(w => 1 + wordBonus(w, t));
  const total = weights.reduce((a, b) => a + b, 0);
  const pickWord = () => {
    let r = Math.random() * total;
    for (let i = 0; i < words.length; i++) { r -= weights[i]; if (r <= 0) return words[i]; }
    return words[words.length - 1];
  };
  // groups: mix-up drills first, then weak pairs, then focus-weighted groups
  const pickGroup = () => {
    const r = Math.random();
    if (t.conf.length && r < 0.35 * t.strength) return mixGroup(t.conf[Math.floor(Math.random() * t.conf.length)], set);
    if (t.bi.length && r < 0.6 * t.strength) return bigramGroup(t.bi[Math.floor(Math.random() * t.bi.length)], set);
    return makeGroup(set, t.focus, t.weak);
  };
  // with both hands, mix-ups still get a short drill group now and then
  const groupShare = L.phase === 'both' ? (t.conf.length || t.bi.length ? 0.15 * t.strength : 0) : 1 - wordShare;
  let out = [];
  for (let i = 0; i < LINE_ITEMS; i++) {
    let item, tries = 0;
    do {
      item = Math.random() < groupShare ? pickGroup() : pickWord();
    } while (++tries < 6 && out.slice(-3).includes(item));
    out.push(item);
  }
  // bring back up to three words missed earlier, if their keys are still in play
  recycle.filter(r => onlyLetters(r.w, set)).slice(0, 3).forEach(r => {
    out.splice(Math.floor(Math.random() * out.length), 1, r.w);
    r.left--;
  });
  recycle = recycle.filter(r => r.left > 0);
  // real-text block with both hands reads like sentences
  if (L.phase === 'both' && (block === 'real' || (L.punct && Math.random() < 0.5))) { capNext = true; out = punctuate(out, true); }
  return out;
}

/* Free practice helpers */
function pickWords(pool, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    let w, tries = 0;
    do { w = pool[Math.floor(Math.random() * pool.length)]; tries++; }
    while (tries < 12 && out.slice(-4).includes(w));
    out.push(w);
  }
  return out;
}
let capNext = true;
function punctuate(words, isEnd) {
  return words.map((w, i) => {
    if (capNext) { w = w[0].toUpperCase() + w.slice(1); capNext = false; }
    const r = Math.random();
    if (isEnd && i === words.length - 1) { capNext = true; return w + '.'; }
    if (r < 0.08) return w + ',';
    if (r < 0.14) { capNext = true; return w + '.'; }
    if (r < 0.16) { capNext = true; return w + '?'; }
    if (r < 0.17) { capNext = true; return w + '!'; }
    if (r < 0.19) return '"' + w + '"';
    if (r < 0.20) return w + ';';
    if (r < 0.21) return w + ':';
    return w;
  });
}

/* =========================================================
   Typing engine
   Learn mode is an endless stream of lines; each finished line is saved
   as one result. Free practice and the baseline are fixed tests.
   ========================================================= */
const T = {};
const SESSION = { lines: 0, chars: 0, ms: 0, ok: 0, bad: 0, paceLines: 0, paceBeat: 0, confuse: {}, tipLine: -99, tipId: null };
let wordEls = [];
let tickTimer = null;
const BASELINE_SECS = 60;

function currentSource() {
  const mode = S.settings.mode;
  if (mode === 'baseline') return { kind: 'baseline', pool: 'top200', punct: false, timeLimit: BASELINE_SECS, wordLimit: null };
  if (mode === 'practice') {
    const len = S.settings.len;
    const n = parseInt(len.slice(1), 10);
    return { kind: 'practice', pool: S.settings.pool, punct: S.settings.punct, timeLimit: len[0] === 't' ? n : null, wordLimit: len[0] === 'w' ? n : null };
  }
  return { kind: 'learn', pool: null, punct: false, timeLimit: null, wordLimit: null };
}

function restart() {
  clearInterval(tickTimer);
  const src = currentSource();
  capNext = true;
  Object.assign(T, {
    src, pool: null, words: [], typed: [''], wi: 0, startT: 0, endT: 0, running: false, done: false,
    ok: 0, bad: 0, presses: 0, errPos: new Set(), result: null, outcome: null,
    lines: [], lineIdx: 0, cChars: 0, cMs: 0, cOk: 0, cBad: 0, lastPressT: 0,
    block: src.kind === 'learn' ? currentBlock().id : null, lineStartT: 0, paceWpm: 0,
  });
  if (src.kind === 'learn') {
    for (let i = 0; i < 3; i++) appendLine(false);
  } else {
    T.pool = getPool(src.pool);
    let words = pickWords(T.pool, src.wordLimit || 60);
    if (src.punct) words = punctuate(words, !!src.wordLimit);
    T.words = words;
  }
  setMiss(false);
  $('results').hidden = true;
  $('wordsWrap').hidden = false;
  $('typing').classList.remove('active');
  renderAllWords();
  updateModeBar();
  renderStrip();
  updateLive();
  updateTimer();
}

function makeWordEl(w) {
  const el = document.createElement('div');
  el.className = 'word';
  el.innerHTML = [...w].map(c => `<span class="l">${escapeHtml(c)}</span>`).join('');
  return el;
}
function addWord(w, dom) {
  T.words.push(w);
  if (!dom) return;
  const el = makeWordEl(w);
  wordEls.push(el);
  $('words').insertBefore(el, $('caret'));
}
function appendLine(dom) {
  const start = T.words.length;
  makeLine().forEach(w => addWord(w, dom));
  T.lines.push({ start, end: T.words.length - 1 });
}
function extendWords() {
  let more = pickWords(T.pool, 40);
  if (T.src.punct) more = punctuate(more, false);
  more.forEach(w => addWord(w, true));
}
/* After an unlock, replace the lines you have not started with fresh ones
   that include the new key. Only called right at a line boundary. */
function regenerateAhead() {
  const cut = T.wi;
  wordEls.slice(cut).forEach(el => el.remove());
  wordEls.length = cut;
  T.words.length = cut;
  T.typed.length = cut + 1;
  T.typed[cut] = '';
  T.lines.length = T.lineIdx;
  for (let i = 0; i < 3; i++) appendLine(true);
}
/* Rebuild every line that is not on screen yet, so the next lines reflect
   the mistakes you just made. Visible rows: the one above the caret, the
   caret's row and the one below; anything starting two rows down is hidden. */
function refreshHiddenLines() {
  const cur = wordEls[T.wi];
  if (!cur) return;
  const lineH = parseFloat(getComputedStyle($('words')).lineHeight) || 40;
  const rowOf = el => Math.round(el.offsetTop / lineH);
  const curRow = rowOf(cur);
  let li = T.lineIdx + 1;
  while (li < T.lines.length && rowOf(wordEls[T.lines[li].start]) < curRow + 2) li++;
  if (li >= T.lines.length) return;
  const cut = T.lines[li].start;
  wordEls.slice(cut).forEach(el => el.remove());
  wordEls.length = cut;
  T.words.length = cut;
  if (T.typed.length > cut) T.typed.length = cut;
  T.lines.length = li;
  while (T.lines.length - T.lineIdx < 3) appendLine(true);
}
function renderAllWords() {
  const box = $('words');
  box.innerHTML = '';
  box.style.transform = '';
  wordEls = T.words.map(makeWordEl);
  wordEls.forEach(el => box.appendChild(el));
  const pace = document.createElement('div');
  pace.className = 'pace';
  pace.id = 'pace';
  pace.hidden = true;
  box.appendChild(pace);
  const caret = document.createElement('div');
  caret.className = 'caret';
  caret.id = 'caret';
  box.appendChild(caret);
  placeCaret();
}
const posKey = (i, j) => i + ':' + j;
function renderWord(i) {
  const el = wordEls[i];
  if (!el) return;
  const w = T.words[i], t = T.typed[i] || '';
  let html = '';
  for (let j = 0; j < w.length; j++) {
    const missed = T.errPos.has(posKey(i, j));
    const cls = j < t.length ? (missed ? 'l fixed' : 'l ok') : (missed && i === T.wi && j === t.length ? 'l no' : 'l');
    html += `<span class="${cls}">${escapeHtml(w[j])}</span>`;
  }
  el.innerHTML = html;
  el.classList.toggle('space-miss', T.errPos.has(posKey(i, w.length)));
}
function placeCaret() {
  const caret = $('caret');
  const el = wordEls[T.wi];
  if (!caret || !el) return;
  const t = T.typed[T.wi] || '';
  const spans = el.children;
  const box = $('words');
  // measure on screen relative to the text box; offsetLeft would break whenever
  // a word gets its own transform (shake) and becomes the offset parent
  const boxR = box.getBoundingClientRect();
  const atEnd = t.length >= spans.length;
  const r = spans[atEnd ? spans.length - 1 : t.length].getBoundingClientRect();
  caret.style.left = ((atEnd ? r.right : r.left) - boxR.left) + 'px';
  caret.style.top = (r.top - boxR.top) + 'px';
  const lineH = parseFloat(getComputedStyle(box).lineHeight) || 40;
  const line = Math.round(el.offsetTop / lineH);
  box.style.transform = `translateY(${-Math.max(0, line - 1) * lineH}px)`;
  const w = T.words[T.wi];
  showNextKey(T.done ? null : t.length < w.length ? w[t.length] : ' ');
}

function startRun() {
  T.running = true;
  T.startT = performance.now();
  lastKeyT = T.startT;
  $('typing').classList.add('active');
  tickTimer = setInterval(tick, 200);
}
function elapsed() {
  if (!T.startT) return 0;
  return (T.done ? T.endT : performance.now()) - T.startT;
}
function tick() {
  if (T.src.timeLimit && elapsed() >= T.src.timeLimit * 1000) { finish(); return; }
  updateLive();
  updateTimer();
  if (T.src.kind === 'learn') renderDaily();
}

/* Strict input: the cursor only moves on the correct key. Each character
   (and each space) is scored once: right on the first try, or an error. */
function pressKey(c) {
  if (!T.running) startRun();
  const now = performance.now();
  if (T.lastPressT) T.cMs += Math.min(now - T.lastPressT, 1500); // long pauses count as 1.5 s
  T.lastPressT = now;
  T.presses++;
  if (T.src.kind === 'learn' && !T.lineStartT) {
    T.lineStartT = now;
    T.paceWpm = T.block === 'speed' ? computePace() : 0;
  }
  const w = T.words[T.wi], t = T.typed[T.wi];
  const pos = t.length;
  const exp = pos < w.length ? w[pos] : ' ';
  const k = posKey(T.wi, pos);
  const firstMiss = !T.errPos.has(k);
  if (c !== exp) {
    if (firstMiss) {
      T.errPos.add(k);
      T.bad++; T.cBad++;
      recordKey(exp, false);
      const pair = exp.toLowerCase() + '>' + c.toLowerCase();
      SESSION.confuse[pair] = (SESSION.confuse[pair] || 0) + 1;
      recordMistakeData(pos, w, exp, false, c);
    }
    flashKey(c, false);
    flashKey(exp, false);
    shakeWord();
    renderWord(T.wi);
    setMiss(true);
    updateLive();
    return;
  }
  if (firstMiss) { T.ok++; T.cOk++; recordKey(exp, true); recordMistakeData(pos, w, exp, true); } else lastKeyT = now;
  T.cChars++;
  flashKey(c, true);
  setMiss(false);
  if (exp === ' ') {
    T.wi++;
    T.typed[T.wi] = T.typed[T.wi] || '';
    renderWord(T.wi - 1);
    if (T.src.kind === 'learn') {
      if (T.wi > T.lines[T.lineIdx].end) finishLine();
      while (T.lines.length - T.lineIdx < 3) appendLine(true);
    } else {
      if (T.wi >= T.words.length && !T.src.timeLimit) { finish(); return; }
      if (T.src.timeLimit && T.wi > T.words.length - 20) extendWords();
    }
    updateTimer();
  } else {
    T.typed[T.wi] = t + c;
    renderWord(T.wi);
    if (T.src.wordLimit && T.wi === T.words.length - 1 && T.typed[T.wi] === w) { finish(); return; }
  }
  placeCaret();
  updateLive();
}
function typeSpace() {
  if (!T.running) return; // a space before the first letter does nothing
  pressKey(' ');
}
function setMiss(on) { $('typing').classList.toggle('miss', on); }
function shakeWord() {
  const el = wordEls[T.wi];
  if (!el) return;
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
}

/* One finished line in Learn mode */
function finishLine() {
  const line = T.lines[T.lineIdx];
  for (let i = line.start; i <= line.end; i++) {
    for (let j = 0; j <= T.words[i].length; j++) {
      if (T.errPos.has(posKey(i, j))) { addRecycle(T.words[i]); break; }
    }
  }
  if (T.cMs >= 500) {
    const res = {
      t: Date.now(),
      wpm: round1(T.cChars / 5 / (T.cMs / 60000)),
      acc: round1(T.cOk / Math.max(1, T.cOk + T.cBad) * 100),
      secs: round1(T.cMs / 1000),
      src: 'learn',
      pool: S.learn.phase,
    };
    S.history.push(res);
    if (S.history.length > 5000) S.history = S.history.slice(-5000);
    T.lastLine = res;
    SESSION.lines++; SESSION.chars += T.cChars; SESSION.ms += T.cMs; SESSION.ok += T.cOk; SESSION.bad += T.cBad;
    if (T.block === 'speed' && T.paceWpm) {
      SESSION.paceLines++;
      if (res.wpm >= T.paceWpm) SESSION.paceBeat++;
    }
    addDaily(T.cMs);
    checkMilestones();
  }
  T.cChars = 0; T.cMs = 0; T.cOk = 0; T.cBad = 0;
  T.lineStartT = 0;
  T.lineIdx++;
  const before = { phase: S.learn.phase, u: S.learn.u };
  const unlocked = checkUnlock();
  const blockNow = currentBlock().id;
  const blockChanged = blockNow !== T.block;
  if (blockChanged) {
    T.block = blockNow;
    const b = currentBlock();
    toast(`${b.name}: ${b.how}.`, 4500);
  }
  fadeMistakes();
  save();
  if (unlocked || blockChanged) regenerateAhead();
  else refreshHiddenLines();
  if (unlocked) tipForUnlock(before);
  else maybeTip();
  updateStatic();
  updatePill();
  renderStrip();
  paintHeat();
}

function counts() {
  let correct = 0;
  const upto = Math.min(T.wi, T.words.length);
  for (let i = 0; i < upto; i++) correct += T.words[i].length + 1;
  if (T.wi < T.words.length) correct += (T.typed[T.wi] || '').length;
  return { correct, all: T.presses };
}
function liveWpm() {
  if (T.src.kind === 'learn') {
    if (T.cMs >= 1500) return T.cChars / 5 / (T.cMs / 60000);
    return T.lastLine ? T.lastLine.wpm : 0;
  }
  const ms = elapsed();
  if (ms < 1000) return 0;
  return counts().correct / 5 / (ms / 60000);
}
function liveAcc() {
  if (T.src.kind === 'learn') {
    const n = T.cOk + T.cBad;
    if (n) return T.cOk / n * 100;
    return T.lastLine ? T.lastLine.acc : 100;
  }
  const n = T.ok + T.bad;
  return n ? (T.ok / n) * 100 : 100;
}

/* End of a Free practice test or the baseline */
function finish() {
  clearInterval(tickTimer);
  T.endT = T.src.timeLimit ? T.startT + T.src.timeLimit * 1000 : performance.now();
  T.done = true;
  T.running = false;
  $('typing').classList.remove('active');
  setMiss(false);
  const ms = elapsed();
  const c = counts();
  const res = {
    t: Date.now(),
    wpm: round1(c.correct / 5 / (ms / 60000)),
    acc: round1(liveAcc()),
    secs: round1(ms / 1000),
    src: T.src.kind,
    pool: T.src.pool,
  };
  const counted = c.correct >= 10;
  let outcome = null, prevAvg10 = null;
  if (counted) {
    prevAvg10 = S.history.length ? avg(S.history.slice(-10).map(h => h.wpm)) : null;
    S.history.push(res);
    if (T.src.kind === 'baseline') outcome = applyBaseline(res);
    checkMilestones();
  }
  save();
  T.result = res;
  T.outcome = outcome;
  showResults(res, outcome, counted, prevAvg10);
  updateStatic();
  updateLive(true);
  updatePill();
  showNextKey(null);
  paintHeat();
  updateTimer();
}

/* Baseline: sets the key target from your speed. A strong, accurate result
   skips the one-hand phases. It never moves you backwards. */
function applyBaseline(res) {
  const L = S.learn;
  L.target = Math.max(20, Math.min(50, Math.round(res.wpm * 0.75 / 5) * 5));
  let skipped = false;
  if (res.acc >= 92 && res.wpm >= 30 && L.phase !== 'both') {
    L.phase = 'both'; L.u = ORDER.length; L.newest = null; skipped = true;
  }
  S.baseline = { t: res.t, wpm: res.wpm, acc: res.acc };
  return { skipped, target: L.target };
}

function showResults(res, outcome, counted, prevAvg10) {
  $('wordsWrap').hidden = true;
  const box = $('results');
  box.hidden = false;
  const isBase = T.src.kind === 'baseline';
  let verdict;
  if (!counted) {
    verdict = 'That run was too short to count. Type a few more words next time.';
  } else if (isBase) {
    verdict = outcome.skipped
      ? 'Your speed and accuracy are high enough to skip the one-hand phases: you go straight to real words with both hands.'
      : 'You start with the left hand: A S D F G.';
    verdict += ` Your key target is ${outcome.target} wpm: a key counts as learned after 50 presses, once you type it that fast with at most one miss in its last 30 presses.`;
    if (res.acc < 85) verdict += ' Accuracy is what holds you back right now, not speed. Slow down until you hit almost every key; the speed comes back on its own.';
  } else {
    verdict = prevAvg10 != null ? `Your 10-point average before this run was ${round1(prevAvg10)} wpm.` : 'Practice run saved.';
  }
  const primary = isBase ? (counted ? 'Start learning' : 'Try again') : 'Next test';
  box.innerHTML = `
    <div class="res-main">
      <div class="res-big"><span class="n">${Math.round(res.wpm)}</span><span class="u">wpm</span></div>
      <div class="res-big"><span class="n">${res.acc}</span><span class="u">% accuracy</span></div>
      <div class="res-small">
        <span>time</span><b>${res.secs}s</b>
        <span>characters</span><b>${T.ok + T.bad}</b>
        <span>missed first try</span><b>${T.bad}</b>
        <span>wrong key presses</span><b>${Math.max(0, T.presses - T.ok - T.bad)}</b>
      </div>
    </div>
    <p class="res-verdict">${verdict}</p>
    <div class="res-actions"><button class="btn primary" id="btnContinue">${primary} <kbd>Enter</kbd></button></div>`;
  $('btnContinue').onclick = continueAfter;
}
function continueAfter() {
  if (T.src.kind === 'baseline' && T.outcome) { S.settings.mode = 'learn'; save(); }
  restart();
}

/* =========================================================
   Speed block: a pace marker runs ahead at 10% above your recent average
   ========================================================= */
function computePace() {
  const recent = S.history.filter(h => h.src === 'learn').slice(-10);
  const base = recent.length ? avg(recent.map(h => h.wpm)) : S.learn.target;
  return Math.round(Math.max(S.learn.target, base) * 1.1);
}
function paceFrame() {
  requestAnimationFrame(paceFrame);
  const el = $('pace');
  if (!el) return;
  if (!T.src || T.src.kind !== 'learn' || T.block !== 'speed' || !T.lineStartT || !T.running || view !== 'train') { el.hidden = true; return; }
  const line = T.lines[T.lineIdx];
  if (!line) { el.hidden = true; return; }
  let chars = (performance.now() - T.lineStartT) / 60000 * T.paceWpm * 5;
  let i = line.start;
  while (i < line.end && chars > T.words[i].length + 1) { chars -= T.words[i].length + 1; i++; }
  const w = wordEls[i];
  if (!w) return;
  const j = Math.min(Math.floor(chars), T.words[i].length);
  const spans = w.children;
  const boxR = $('words').getBoundingClientRect();
  const atEnd = j >= spans.length;
  const r = spans[atEnd ? spans.length - 1 : j].getBoundingClientRect();
  el.style.left = ((atEnd ? r.right : r.left) - boxR.left) + 'px';
  el.style.top = (r.top - boxR.top) + 'px';
  el.hidden = false;
}

/* =========================================================
   Tips: short coaching based on what your typing shows
   ========================================================= */
// KEY_POS and HOME_OF come from buildModel(), so they follow the chosen layout
function direction(from, to) {
  const a = KEY_POS[from], b = KEY_POS[to];
  if (!a || !b) return '';
  const v = b.r < a.r ? 'up' : b.r > a.r ? 'down' : '';
  const dx = b.x - a.x;
  const h = Math.abs(dx) >= 0.45 ? (dx > 0 ? 'right' : 'left') : '';
  if (v && h) return `${v} and to the ${h} of`;
  if (v) return `straight ${v} from`;
  if (h) return `to the ${h} of`;
  return 'on';
}
function reachText(k) {
  const f = FINGER_OF[k], home = HOME_OF[f];
  if (!home || home === k) return `your ${FINGER_NAME[f]}, on its home key`;
  return `your ${FINGER_NAME[f]}, ${direction(home, k)} ${home.toUpperCase()}`;
}
function showTip(id, text) {
  SESSION.tipLine = SESSION.lines;
  SESSION.tipId = id;
  (SESSION.tipSeen = SESSION.tipSeen || {})[id] = SESSION.lines;
  $('tip').textContent = text;
  $('tip').hidden = false;
}
function tipForUnlock(before) {
  const L = S.learn;
  if (before.phase === 'left' && L.phase === 'right') {
    showTip('phase-right', 'Right hand now. Rest on J K L ; with your index finger on the bump under J. H is your right index finger too: reach to the left of J and come straight back.');
  } else if (L.phase === 'both' && before.phase !== 'both') {
    showTip('phase-both', 'Both hands from here. Keep both index fingers on the F and J bumps and let each hand do its own side; the on-screen keyboard colours show which finger owns each key.');
  } else if (L.newest && L.u !== before.u) {
    const k = L.newest;
    showTip('new-' + k, `New key ${k.toUpperCase()}: ${reachText(k)}. Return to the home key after every press, even when the next letter is ${k.toUpperCase()} again.`);
  }
}
function maybeTip() {
  if (SESSION.tipId && SESSION.lines - SESSION.tipLine >= 5) { $('tip').hidden = true; SESSION.tipId = null; }
  if (SESSION.lines - SESSION.tipLine < 3) return;
  const seen = SESSION.tipSeen || {};
  const fresh = id => seen[id] == null || SESSION.lines - seen[id] >= 15;
  const learnLines = S.history.filter(h => h.src === 'learn');
  const last3 = learnLines.slice(-3), last5 = learnLines.slice(-5);

  // 1. the same mix-up keeps happening (most specific, so it goes first)
  const pairs = Object.entries(SESSION.confuse).filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]);
  for (const [pair, n] of pairs) {
    const [want, got] = pair.split('>');
    if (!fresh('mix-' + pair)) continue;
    let text;
    if (want === ' ') text = `${n} times you went into the next letter instead of pressing Space. Finish each word with a deliberate tap of your thumb.`;
    else if (got === ' ') text = `${n} times you pressed Space before the word was finished. Read the whole word before you start it.`;
    else if (!/^[a-z]$/.test(want) || !/^[a-z]$/.test(got)) continue;
    else if (/^[lr]i$/.test(FINGER_OF[got]) && !/^[lr]i$/.test(FINGER_OF[want])) text = `Your index finger keeps reaching for ${want.toUpperCase()} (${n} times you hit ${got.toUpperCase()}). That's the old hunt-and-peck habit. Park the index finger on its bump, press ${want.toUpperCase()} with ${reachText(want)}, and go slower than feels natural. The next lines drill ${want.toUpperCase()} and ${got.toUpperCase()} side by side.`;
    else if (FINGER_OF[want] === FINGER_OF[got]) text = `You often press ${got.toUpperCase()} when you mean ${want.toUpperCase()}. Both belong to your ${FINGER_NAME[FINGER_OF[want]]}; ${want.toUpperCase()} is ${direction(got, want)} ${got.toUpperCase()}.`;
    else text = `You often press ${got.toUpperCase()} when you mean ${want.toUpperCase()}. ${want.toUpperCase()} belongs to ${reachText(want)}, not your ${FINGER_NAME[FINGER_OF[got]]}.`;
    SESSION.confuse[pair] = 0;
    showTip('mix-' + pair, text);
    return;
  }
  // 2. accuracy slipping
  if (last3.length === 3 && avg(last3.map(h => h.acc)) < 90 && fresh('acc')) {
    showTip('acc', `Your accuracy slipped to ${Math.round(avg(last3.map(h => h.acc)))}% over the last three lines. Ease off a little: keys unlock on clean presses, not fast ones.`);
    return;
  }
  // 3. a long pause before one key usually means a look at the keyboard
  const A = activeKeys().filter(c => S.keys[c] && S.keys[c].ms && S.keys[c].n >= 10);
  if (A.length >= 3) {
    const mean = avg(A.map(c => S.keys[c].ms));
    const slow = A.slice().sort((x, y) => S.keys[y].ms - S.keys[x].ms)[0];
    const ms = S.keys[slow].ms;
    if (ms > mean * 1.8 && ms > 350 && fresh('slow-' + slow)) {
      showTip('slow-' + slow, `You pause before ${slow.toUpperCase()} (about ${Math.round(ms)} ms, other keys ${Math.round(mean)} ms). That pause is usually a glance at the keyboard. Keep your eyes on the text and let ${reachText(slow)} find it.`);
      return;
    }
  }
  // 4. clean but slow: time to push
  if (last5.length === 5 && last5.every(h => h.acc >= 98) && avg(last5.map(h => h.wpm)) < S.learn.target && fresh('push')) {
    showTip('push', `Five clean lines in a row. You can afford to push the speed now; keys unlock once they reach ${S.learn.target} wpm.`);
  }
}

/* =========================================================
   Meter, strip, labels
   ========================================================= */
function renderDaily() {
  const f = (todayMs() + (T.cMs || 0)) / goalMs();
  const b = currentBlock(T.cMs || 0);
  let edge = 0;
  $('dailyBar').innerHTML = BLOCKS.map(bl => {
    const fill = Math.max(0, Math.min(1, (f - edge) / bl.share));
    edge += bl.share;
    return `<div class="db-seg${bl.id === b.id ? ' now' : ''}" style="--share:${bl.share};--fill:${fill.toFixed(3)}" title="${bl.name}"><i></i></div>`;
  }).join('');
  const done = fmtTime(Math.min(todayMs() + (T.cMs || 0), goalMs() * 9));
  const streak = streakNow();
  let text = `Today: <b>${b.name}</b>, ${b.how}. ${done} of ${S.learn.goalMin}:00.`;
  if (b.id === 'speed' && SESSION.paceLines) text += ` Pace beaten on ${SESSION.paceBeat} of ${SESSION.paceLines} lines.`;
  if (streak) text += ` Streak: ${streak} ${streak === 1 ? 'day' : 'days'}.`;
  const r = rolling(), nm = nextMilestone();
  if (r && nm) text += ` Next milestone ${nm} wpm, your average ${Math.round(r.wpm)}.`;
  $('dailyText').innerHTML = text;
}

const round1 = x => Math.round(x * 10) / 10;
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const fmt = x => (x || x === 0) ? String(Math.round(x * 10) / 10) : '–';
const fmtTime = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function updateLive(final) {
  const wpm = final && T.result ? T.result.wpm : liveWpm();
  const acc = final && T.result ? T.result.acc : liveAcc();
  $('mWpm').textContent = Math.round(wpm);
  $('mAcc').textContent = round1(acc);
}
function updateTimer() {
  const el = $('timer');
  if (!T.src) return;
  if (T.done) el.textContent = '';
  else if (T.src.kind === 'learn') el.textContent = fmtTime(SESSION.ms + T.cMs);
  else if (T.src.timeLimit) el.textContent = Math.max(0, T.src.timeLimit - Math.floor(elapsed() / 1000));
  else el.textContent = `${Math.min(T.wi, T.words.length)}/${T.words.length}`;
}
function setDelta(el, v, ref, suffix = '') {
  el.textContent = v == null ? '–' : fmt(v) + suffix;
  el.classList.remove('up', 'down');
  if (v != null && ref && Math.abs(v - ref) >= 0.5) el.classList.add(v > ref ? 'up' : 'down');
}
function updateStatic() {
  const H = S.history;
  const has = H.length > 0;
  const last = H[H.length - 1];
  const wAll = avg(H.map(h => h.wpm)), aAll = avg(H.map(h => h.acc));
  $('mWpmLast').textContent = has ? fmt(last.wpm) : '–';
  setDelta($('mWpmAvg10'), has ? avg(H.slice(-10).map(h => h.wpm)) : null, wAll);
  $('mWpmAvg').textContent = has ? fmt(wAll) : '–';
  $('mWpmBest').textContent = has ? fmt(Math.max(...H.map(h => h.wpm))) : '–';
  $('mAccLast').textContent = has ? fmt(last.acc) + '%' : '–';
  setDelta($('mAccAvg10'), has ? avg(H.slice(-10).map(h => h.acc)) : null, aAll, '%');
  $('mAccAvg').textContent = has ? fmt(aAll) + '%' : '–';
  $('mTests').textContent = H.length;
}
function updateModeBar() {
  const mode = S.settings.mode;
  $('baselineBanner').hidden = !!S.baseline || mode === 'baseline';
  $('practiceOpts').hidden = mode !== 'practice';
  $('strip').hidden = mode !== 'learn';
  if (mode !== 'learn') $('tip').hidden = true;
  $('stageInfo').hidden = mode !== 'baseline';
  if (mode === 'baseline') {
    $('stageInfo').innerHTML = `<b>Baseline test</b>: ${BASELINE_SECS} seconds of common words. Type the way you normally do. <kbd>Esc</kbd> cancels.`;
  }
  $('hintLine').innerHTML = mode === 'learn'
    ? 'Keep typing; lines keep coming. A wrong key never moves the cursor, and letters you missed on the first try turn red. <kbd>Tab</kbd> gives you fresh lines.'
    : '<kbd>Tab</kbd> restart &nbsp; <kbd>Enter</kbd> continue after a test &nbsp; A wrong key never moves the cursor.';
  document.querySelectorAll('#modeSeg button').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
}
function keyTitle(c) {
  const st = S.keys[c];
  if (!st || !st.ms) return `${c.toUpperCase()}: not typed yet`;
  return `${c.toUpperCase()}: ${keyDetail(c)}`;
}
function renderStrip() {
  const learn = S.settings.mode === 'learn';
  const A = activeKeys();
  ORDER.forEach(c => [keyEls[c], keyEls[c + '2']].forEach(el => el && el.classList.toggle('locked', learn && !A.includes(c))));
  if (!learn) return;
  renderDaily();
  const L = S.learn;
  const focus = focusKey(A);
  const list = L.phase === 'left' ? LEFT_ORDER : L.phase === 'right' ? RIGHT_ORDER : KB_LETTERS;
  $('stripKeys').innerHTML = list.map(c => {
    const on = A.includes(c);
    const p = on ? keyProgress(c) : 0;
    const cls = !on ? 'locked' : atTarget(c) ? 'mastered' : 'on';
    return `<span class="ks ${cls}${on && c === focus ? ' focus' : ''}" style="--p:${p.toFixed(2)}" title="${keyTitle(c)}"><b>${c.toUpperCase()}</b><i></i></span>`;
  }).join('');
  const done = A.filter(atTarget).length;
  let label = `<b>${PHASES[L.phase]}</b>: ${done} of ${A.length} keys at ${L.target} wpm. Focus: <b>${focus.toUpperCase()}</b>`;
  const set = A.join('');
  const drills = [
    ...topConfusions(set, 2).map(([a, c]) => `${a.toUpperCase()}/${c.toUpperCase()} mix-ups`),
    ...weakBigrams(set, 3).filter(bg => !bg.includes(' ')).map(bg => `“${bg}”`),
  ];
  if (drills.length) label += `. Drilling ${drills.join(', ')}`;
  if (L.phase === 'both' && L.punct) label += '. Capitals and punctuation on';
  $('stripLabel').innerHTML = label;
  const sw = SESSION.ms ? SESSION.chars / 5 / (SESSION.ms / 60000) : 0;
  const sa = SESSION.ok + SESSION.bad ? SESSION.ok / (SESSION.ok + SESSION.bad) * 100 : 0;
  $('sessionInfo').textContent = SESSION.lines
    ? `This session: ${SESSION.lines} lines, ${Math.round(sw)} wpm, ${round1(sa)}%`
    : 'Start typing; your session stats show up here.';
}
function updatePill() {
  const L = S.learn;
  const n = L.phase === 'both' ? ORDER.length : L.u;
  $('tierPill').innerHTML = `${PHASES[L.phase]}: <b>${n} of ${ORDER.length} keys</b>`;
}

let toastTimer;
function toast(msg, ms = 3200) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

/* =========================================================
   Keys view
   ========================================================= */
function renderKeys() {
  const L = S.learn;
  const A = activeKeys();
  const focus = focusKey(A);
  const phaseIdx = { left: 0, right: 1, both: 2 }[L.phase];
  const sections = [
    ['Left hand', LEFT_ORDER, 'Only the left-hand keys you have unlocked: random letter groups at first, real words as soon as there are enough of them.'],
    ['Right hand', RIGHT_ORDER, 'Same idea for the right hand. J K L H have no vowels between them, so the first lines are letter groups only.'],
    ['Both hands', null, 'Real words with every key, weighted toward your weakest keys. Once every key is at target, capitals and punctuation join in.'],
  ];
  $('keyPhases').innerHTML = sections.map(([title, keys, why], si) => {
    const cls = si < phaseIdx ? 'done' : si === phaseIdx ? 'current' : 'locked';
    const status = si < phaseIdx ? 'Done' : si === phaseIdx ? 'You are here' : 'Locked';
    const cards = keys ? `<div class="key-cards">${keys.map(c => {
      const unlocked = ORDER.indexOf(c) < L.u || L.phase === 'both';
      const st = S.keys[c];
      const p = unlocked ? keyProgress(c) : 0;
      const state = !unlocked ? 'locked' : atTarget(c) ? 'mastered' : '';
      const stText = !unlocked ? 'Locked' : atTarget(c) ? (p >= 1 ? 'At target' : 'Learned, slipping') : 'Learning';
      const detail = keyDetail(c);
      return `<div class="kc ${state}${A.includes(c) && c === focus ? ' focus' : ''}" style="--p:${p.toFixed(2)}">
        <div class="kc-top"><span class="c">${c.toUpperCase()}</span><span class="st">${stText}</span></div>
        <div class="bar"><i></i></div>
        <div class="d">${FINGER_NAME[FINGER_OF[c]]}</div>
        <div class="d">${detail}</div>
      </div>`;
    }).join('')}</div>` : '';
    return `<section class="phase ${cls}"><div class="phase-head"><h2>${title}</h2><span class="ph-status">${status}</span></div><p class="why">${why}</p>${cards}</section>`;
  }).join('');
  const b = S.baseline;
  $('baselineText').textContent = b && b.wpm != null
    ? `Baseline on ${new Date(b.t).toLocaleDateString()}: ${fmt(b.wpm)} wpm at ${fmt(b.acc)}%.`
    : 'No baseline test yet. It sets your key target and can skip the one-hand phases.';
  $('btnRetakeBaseline').textContent = b && b.wpm != null ? 'Retake baseline test' : 'Take baseline test';
  $('optTarget').value = String(L.target);
  $('optGoal').value = String(L.goalMin);
}
$('optGoal').addEventListener('change', e => {
  S.learn.goalMin = parseInt(e.target.value, 10);
  save(); e.target.blur(); renderStrip();
});
(function fillTargets() {
  const sel = $('optTarget');
  for (let v = 15; v <= 80; v += 5) sel.add(new Option(String(v), String(v)));
})();
$('optTarget').addEventListener('change', e => {
  S.learn.target = parseInt(e.target.value, 10);
  save(); e.target.blur(); renderKeys(); renderStrip();
});
$('btnUnlock').addEventListener('click', e => {
  e.currentTarget.blur();
  const msg = unlockNext();
  if (!msg) { toast('Everything is already unlocked'); return; }
  save(); toast(msg, 5000); renderKeys(); updatePill(); restart();
});
$('btnRestartCourse').addEventListener('click', e => {
  e.currentTarget.blur();
  if (!confirm('Lock every key again and restart from the left hand? Your history and key stats are kept.')) return;
  S.learn = freshLearn(S.learn.target, S.learn.goalMin);
  save(); renderKeys(); updatePill(); restart();
});

/* =========================================================
   Stats view
   ========================================================= */
function renderStats() {
  const H = S.history;
  const has = H.length > 0;
  const secs = H.reduce((a, h) => a + (h.secs || 0), 0);
  const L = S.learn;
  const cards = [
    ['Lines and tests', H.length],
    ['Time typing', secs >= 3600 ? `${Math.floor(secs / 3600)}h ${Math.round(secs % 3600 / 60)}m` : `${Math.round(secs / 60)}m`],
    ['Average wpm', has ? fmt(avg(H.map(h => h.wpm))) : '–'],
    ['Last 10 average', has ? fmt(avg(H.slice(-10).map(h => h.wpm))) : '–'],
    ['Best wpm', has ? fmt(Math.max(...H.map(h => h.wpm))) : '–'],
    ['Average accuracy', has ? fmt(avg(H.map(h => h.acc))) + '%' : '–'],
    ['Keys unlocked', `${L.phase === 'both' ? ORDER.length : L.u}/${ORDER.length}`],
  ];
  $('statCards').innerHTML = cards.map(([k, v]) => `<div class="sc"><div class="v">${v}</div><div class="k">${k}</div></div>`).join('');
  const r = rolling(), nm = nextMilestone();
  $('mileNote').textContent = `A milestone counts once your average over the last ${MILE_WINDOW} lines or tests of real words with both hands reaches it, at ${MILE_ACC}% accuracy or better. One-hand lines and key drills don't count. ` +
    (r ? `Your average right now: ${fmt(r.wpm)} wpm at ${fmt(r.acc)}%.` : `You need ${MILE_MIN} qualifying lines or tests before it starts counting.`);
  $('milestones').innerHTML = MILESTONES.map(m => {
    const got = S.milestones[m];
    const cls = got ? 'got' : m === nm ? 'next' : 'far';
    return `<div class="ms ${cls}">${m}<small>${got ? new Date(got).toLocaleDateString() : m === nm ? 'next' : 'wpm'}</small></div>`;
  }).join('');
  const recent = H.slice(-100);
  drawChart($('chartWpm'), recent.map(h => h.wpm), {});
  drawChart($('chartAcc'), recent.map(h => h.acc), { max: 100 });
  const wk = weakKeys(8);
  $('weakKeys').innerHTML = wk.length
    ? wk.map(k => `<div class="wk"><div class="c">${k.c}</div><div class="d">${fmt((1 - k.err) * 100)}% hit, ${Math.round(k.ms || 0)} ms</div></div>`).join('')
    : '<p class="muted">Type a little first. A key needs 15 presses before it is ranked.</p>';
}
const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function drawChart(cv, vals, opt) {
  const dpr = window.devicePixelRatio || 1;
  const w = cv.clientWidth, h = cv.clientHeight;
  cv.width = w * dpr; cv.height = h * dpr;
  const ctx = cv.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);
  ctx.font = '12px Figtree, sans-serif';
  if (vals.length < 2) {
    ctx.fillStyle = cssVar('--dim');
    ctx.fillText('Finish two or more lines to see a trend.', 16, 28);
    return;
  }
  const pad = { l: 40, r: 14, t: 14, b: 14 };
  let lo = Math.floor((Math.min(...vals) - 3) / 5) * 5;
  let hi = Math.ceil((Math.max(...vals) + 3) / 5) * 5;
  if (opt.max) hi = Math.min(hi, opt.max);
  if (hi - lo < 10) lo = hi - 10;
  const X = i => pad.l + (i / (vals.length - 1)) * (w - pad.l - pad.r);
  const Y = v => pad.t + (1 - (v - lo) / (hi - lo)) * (h - pad.t - pad.b);
  ctx.strokeStyle = cssVar('--line'); ctx.fillStyle = cssVar('--dim'); ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const v = lo + (hi - lo) * i / 4;
    const y = Math.round(Y(v)) + 0.5;
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke();
    ctx.fillText(Math.round(v), 8, y + 4);
  }
  vals.forEach((v, i) => { ctx.beginPath(); ctx.arc(X(i), Y(v), 2.5, 0, Math.PI * 2); ctx.fill(); });
  ctx.strokeStyle = cssVar('--accent'); ctx.lineWidth = 2; ctx.beginPath();
  vals.forEach((v, i) => {
    const m = avg(vals.slice(Math.max(0, i - 9), i + 1));
    if (i) ctx.lineTo(X(i), Y(m)); else ctx.moveTo(X(i), Y(m));
  });
  ctx.stroke();
}

$('btnExport').onclick = () => {
  const blob = new Blob([JSON.stringify(S)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `tenfold-progress-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('fileImport').onchange = e => {
  const f = e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const s = JSON.parse(r.result);
      if (!s || !Array.isArray(s.history)) throw new Error('shape');
      if (!confirm('Replace your current progress with the imported file?')) return;
      S = normalize(s);
      save(); refreshAll(); toast('Progress imported');
    } catch (err) { toast('That file is not a Tenfold progress export'); }
  };
  r.readAsText(f);
  e.target.value = '';
};
$('btnReset').onclick = () => {
  if (!confirm('Delete all history, key stats and course progress? This cannot be undone.')) return;
  S = freshState(); save(); refreshAll(); toast('Progress reset');
};

/* =========================================================
   Views, settings, input
   ========================================================= */
let view = 'train';
function showView(v) {
  view = v;
  document.querySelectorAll('.view').forEach(s => s.classList.toggle('active', s.id === 'view-' + v));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === v));
  if (v === 'keys') renderKeys();
  if (v === 'stats') renderStats();
  if (v === 'train') placeCaret();
}
document.querySelectorAll('.nav-btn').forEach(b => b.addEventListener('click', () => { b.blur(); showView(b.dataset.view); }));
document.querySelectorAll('#modeSeg button').forEach(b => b.addEventListener('click', () => {
  b.blur();
  S.settings.mode = b.dataset.mode; save(); restart();
}));
[['optPool', 'pool'], ['optLen', 'len']].forEach(([id, k]) => {
  $(id).addEventListener('change', e => { S.settings[k] = e.target.value; save(); e.target.blur(); restart(); });
});
function startBaseline(e) {
  if (e) e.currentTarget.blur();
  S.settings.mode = 'baseline';
  save();
  showView('train');
  restart();
}
$('btnBaseline').addEventListener('click', startBaseline);
$('btnRetakeBaseline').addEventListener('click', startBaseline);
$('btnSkipBaseline').addEventListener('click', e => {
  e.currentTarget.blur();
  S.baseline = { skipped: true, t: Date.now() };
  S.settings.mode = 'learn';
  save();
  restart();
});
$('optPunct').addEventListener('change', e => { S.settings.punct = e.target.checked; save(); e.target.blur(); restart(); });
const applyKb = () => { $('keyboard').classList.toggle('hidden', !S.settings.kb); $('fingerHint').hidden = !S.settings.kb; };
$('optKb').addEventListener('change', e => { S.settings.kb = e.target.checked; save(); applyKb(); e.target.blur(); });
$('optHeat').addEventListener('change', e => { S.settings.heat = e.target.checked; save(); paintHeat(); e.target.blur(); });
(function fillBoardOptions() {
  Object.entries(LOCALES).forEach(([v, l]) => $('optLocale').add(new Option(l.name, v)));
  Object.entries(BOARDS).forEach(([v, name]) => $('optBoard').add(new Option(name, v)));
})();
[['optLocale', 'locale'], ['optBoard', 'board']].forEach(([id, k]) => {
  $(id).addEventListener('change', e => {
    S.settings[k] = e.target.value;
    save(); e.target.blur();
    buildKeyboard(); paintHeat(); renderStrip(); placeCaret();
  });
});

document.addEventListener('keydown', e => {
  if (view !== 'train') return;
  const tag = e.target.tagName;
  if (tag === 'SELECT' || tag === 'INPUT') return;
  if (tag === 'BUTTON') e.target.blur();
  $('wordsWrap').classList.remove('blur');

  if (e.key === 'Tab') { e.preventDefault(); restart(); return; }
  if (e.key === 'Escape') {
    if (S.settings.mode === 'baseline') { S.settings.mode = 'learn'; save(); }
    restart(); return;
  }
  if (T.done) {
    if (e.key === 'Enter') { e.preventDefault(); continueAfter(); }
    return;
  }
  if (e.ctrlKey || e.metaKey || (e.altKey && !e.ctrlKey)) return;
  if (e.key === 'Backspace') { e.preventDefault(); return; } // nothing wrong is ever typed
  if (e.key === ' ') { e.preventDefault(); typeSpace(); return; }
  if (e.key.length !== 1) return;
  e.preventDefault();
  pressKey(e.key);
});
window.addEventListener('blur', () => $('wordsWrap').classList.add('blur'));
window.addEventListener('focus', () => $('wordsWrap').classList.remove('blur'));
$('wordsWrap').addEventListener('click', () => {
  if (document.activeElement) document.activeElement.blur();
  $('wordsWrap').classList.remove('blur');
});
let resizeT;
window.addEventListener('resize', () => {
  clearTimeout(resizeT);
  resizeT = setTimeout(() => { placeCaret(); if (view === 'stats') renderStats(); }, 120);
});

function refreshAll() {
  $('optPool').value = S.settings.pool;
  $('optLen').value = S.settings.len;
  $('optPunct').checked = S.settings.punct;
  $('optKb').checked = S.settings.kb;
  $('optHeat').checked = S.settings.heat;
  $('optLocale').value = S.settings.locale;
  $('optBoard').value = S.settings.board;
  buildKeyboard();
  applyKb();
  paintHeat();
  updateStatic();
  updatePill();
  restart();
  showView(view);
}

buildKeyboard();
requestAnimationFrame(paceFrame);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeCaret);
refreshAll();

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

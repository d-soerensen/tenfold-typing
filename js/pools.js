'use strict';

/* =========================================================
   Letter groups and word pools
   ========================================================= */
// LETTERS (which letters sit on which row and hand) comes from the keyboard layout

const uniq = a => [...new Set(a)];
const ALL_WORDS = uniq([...COMMON_WORDS, ...EXTRA_WORDS]);
const TOP1000 = uniq(COMMON_WORDS);
const TOP200 = TOP1000.slice(0, 200);

const onlyLetters = (w, set) => [...w].every(c => set.includes(c));
const hits = (w, set) => [...w].filter(c => set.includes(c)).length;
const alternates = w => {
  for (let i = 1; i < w.length; i++) {
    if (LETTERS.left.includes(w[i]) === LETTERS.left.includes(w[i - 1])) return false;
  }
  return w.length >= 3;
};

/* Pools for Free practice */
const POOL_DEFS = {
  home:        { fn: () => ALL_WORDS.filter(w => w.length > 1 && onlyLetters(w, LETTERS.home)) },
  top:         { fn: () => ALL_WORDS.filter(w => w.length > 1 && onlyLetters(w, LETTERS.top)) },
  bottom:      { fn: () => ALL_WORDS.filter(w => hits(w, LETTERS.bottom) >= 2) },
  left:        { fn: () => ALL_WORDS.filter(w => w.length > 1 && onlyLetters(w, LETTERS.left)) },
  right:       { fn: () => ALL_WORDS.filter(w => w.length > 1 && onlyLetters(w, LETTERS.right)) },
  alt:         { fn: () => ALL_WORDS.filter(alternates) },
  leftHome:    { fn: () => ALL_WORDS.filter(w => w.length > 1 && onlyLetters(w, LETTERS.leftHome)) },
  leftTop:     { fn: () => ALL_WORDS.filter(w => w.length > 1 && onlyLetters(w, LETTERS.leftTop + LETTERS.leftHome) && hits(w, LETTERS.leftTop) > 0) },
  leftBottom:  { fn: () => ALL_WORDS.filter(w => w.length > 1 && onlyLetters(w, LETTERS.left) && hits(w, LETTERS.leftBottom) > 0) },
  rightTop:    { fn: () => ALL_WORDS.filter(w => w.length > 1 && onlyLetters(w, LETTERS.rightTop + LETTERS.rightHome)) },
  rightBottom: { fn: () => ALL_WORDS.filter(w => w.length > 1 && onlyLetters(w, LETTERS.right) && hits(w, LETTERS.rightBottom) > 0) },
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
  kLeftHome:    () => ({ all: LETTERS.leftHome, focus: '' }),
  kLeftTop:     () => ({ all: LETTERS.leftTop + LETTERS.leftHome, focus: LETTERS.leftTop }),
  kLeftBottom:  () => ({ all: LETTERS.leftHome + LETTERS.leftBottom, focus: LETTERS.leftBottom }),
  kLeft:        () => ({ all: LETTERS.left, focus: '' }),
  kRightHome:   () => ({ all: LETTERS.rightHome, focus: '' }),
  kRightTop:    () => ({ all: LETTERS.rightTop + LETTERS.rightHome, focus: LETTERS.rightTop }),
  kRightBottom: () => ({ all: LETTERS.rightBottom + LETTERS.rightHome, focus: LETTERS.rightBottom }),
  kRight:       () => ({ all: LETTERS.right, focus: '' }),
};
Object.entries(KEY_DRILLS).forEach(([name, drill]) => {
  POOL_DEFS[name] = { gen: true, fn: () => { const k = drill(); return Array.from({ length: 300 }, () => makeGroup(k.all, k.focus, '')); } };
});

let poolCache = {};
const resetPools = () => { poolCache = {}; }; // the pools depend on the keyboard layout
function getPool(name) {
  if (name === 'weak') return weakPool();
  const def = POOL_DEFS[name] || POOL_DEFS.top200;
  if (def.gen) return def.fn();
  if (!poolCache[name]) poolCache[name] = def.fn();
  return poolCache[name];
}

'use strict';

/* =========================================================
   Line generator: newest and weakest keys first, missed words come back
   ========================================================= */
const wordCache = {};
function wordsFor(active) {
  const key = active.slice().sort().join('');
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
function lineTargets(active, block) {
  const set = active.join('');
  const strength = block === 'focus' || block === 'extra' ? 1 : 0.5;
  return {
    focus: focusKey(active),
    weak: weakestIn(active, 3).join(''),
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
  const learn = state.learn;
  const block = run.block || currentBlock().id;
  let active = activeKeys();
  // warm-up and speed lines stick to keys you have already learned
  if (block === 'warmup' || block === 'speed') {
    const known = active.filter(atTarget);
    if (known.length >= 3) active = known;
  }
  const set = active.join('');
  const t = lineTargets(active, block);
  let words = wordsFor(active);
  if (learn.phase === 'both' && (block === 'warmup' || block === 'real')) words = TOP200;
  const wordShare = learn.phase === 'both' ? 1 : words.length >= 12 ? (block === 'real' ? 0.9 : 0.6) : 0;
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
  const groupShare = learn.phase === 'both' ? (t.conf.length || t.bi.length ? 0.15 * t.strength : 0) : 1 - wordShare;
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
  if (learn.phase === 'both' && (block === 'real' || (learn.punct && Math.random() < 0.5))) { capNext = true; out = punctuate(out, true); }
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

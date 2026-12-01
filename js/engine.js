'use strict';

/* =========================================================
   Typing engine
   Learn mode is an endless stream of lines; each finished line is saved
   as one result. Free practice and the baseline are fixed tests.
   ========================================================= */
const run = {};
const session = { lines: 0, chars: 0, ms: 0, ok: 0, bad: 0, paceLines: 0, paceBeat: 0, confuse: {}, tipLine: -99, tipId: null, tipSeen: {} };
let wordEls = [];
let tickTimer = null;
const BASELINE_SECS = 60;

function currentSource() {
  const mode = state.settings.mode;
  if (mode === 'baseline') return { kind: 'baseline', pool: 'top200', punct: false, timeLimit: BASELINE_SECS, wordLimit: null };
  if (mode === 'practice') {
    const len = state.settings.len;
    const n = parseInt(len.slice(1), 10);
    return { kind: 'practice', pool: state.settings.pool, punct: state.settings.punct, timeLimit: len[0] === 't' ? n : null, wordLimit: len[0] === 'w' ? n : null };
  }
  return { kind: 'learn', pool: null, punct: false, timeLimit: null, wordLimit: null };
}

function restart() {
  clearInterval(tickTimer);
  const src = currentSource();
  capNext = true;
  Object.assign(run, {
    src, pool: null, words: [], typed: [''], wi: 0, startT: 0, endT: 0, running: false, done: false,
    ok: 0, bad: 0, presses: 0, errPos: new Set(), result: null, outcome: null,
    lines: [], lineIdx: 0, cChars: 0, cMs: 0, cOk: 0, cBad: 0, lastPressT: 0,
    block: src.kind === 'learn' ? currentBlock().id : null, lineStartT: 0, paceWpm: 0,
  });
  if (src.kind === 'learn') {
    for (let i = 0; i < 3; i++) appendLine(false);
  } else {
    run.pool = getPool(src.pool);
    let words = pickWords(run.pool, src.wordLimit || 60);
    if (src.punct) words = punctuate(words, !!src.wordLimit);
    run.words = words;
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
  run.words.push(w);
  if (!dom) return;
  const el = makeWordEl(w);
  wordEls.push(el);
  $('words').insertBefore(el, $('caret'));
}
function appendLine(dom) {
  const start = run.words.length;
  makeLine().forEach(w => addWord(w, dom));
  run.lines.push({ start, end: run.words.length - 1 });
}
function extendWords() {
  let more = pickWords(run.pool, 40);
  if (run.src.punct) more = punctuate(more, false);
  more.forEach(w => addWord(w, true));
}
/* After an unlock, replace the lines you have not started with fresh ones
   that include the new key. Only called right at a line boundary. */
function regenerateAhead() {
  const cut = run.wi;
  wordEls.slice(cut).forEach(el => el.remove());
  wordEls.length = cut;
  run.words.length = cut;
  run.typed.length = cut + 1;
  run.typed[cut] = '';
  run.lines.length = run.lineIdx;
  for (let i = 0; i < 3; i++) appendLine(true);
}
/* Rebuild every line that is not on screen yet, so the next lines reflect
   the mistakes you just made. Visible rows: the one above the caret, the
   caret's row and the one below; anything starting two rows down is hidden. */
function refreshHiddenLines() {
  const cur = wordEls[run.wi];
  if (!cur) return;
  const lineH = parseFloat(getComputedStyle($('words')).lineHeight) || 40;
  const rowOf = el => Math.round(el.offsetTop / lineH);
  const curRow = rowOf(cur);
  let li = run.lineIdx + 1;
  while (li < run.lines.length && rowOf(wordEls[run.lines[li].start]) < curRow + 2) li++;
  if (li >= run.lines.length) return;
  const cut = run.lines[li].start;
  wordEls.slice(cut).forEach(el => el.remove());
  wordEls.length = cut;
  run.words.length = cut;
  if (run.typed.length > cut) run.typed.length = cut;
  run.lines.length = li;
  while (run.lines.length - run.lineIdx < 3) appendLine(true);
}
function renderAllWords() {
  const box = $('words');
  box.innerHTML = '';
  box.style.transform = '';
  wordEls = run.words.map(makeWordEl);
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
  const w = run.words[i], t = run.typed[i] || '';
  let html = '';
  for (let j = 0; j < w.length; j++) {
    const missed = run.errPos.has(posKey(i, j));
    const cls = j < t.length ? (missed ? 'l fixed' : 'l ok') : (missed && i === run.wi && j === t.length ? 'l no' : 'l');
    html += `<span class="${cls}">${escapeHtml(w[j])}</span>`;
  }
  el.innerHTML = html;
  el.classList.toggle('space-miss', run.errPos.has(posKey(i, w.length)));
}
function placeCaret() {
  const caret = $('caret');
  const el = wordEls[run.wi];
  if (!caret || !el) return;
  const t = run.typed[run.wi] || '';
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
  const w = run.words[run.wi];
  showNextKey(run.done ? null : t.length < w.length ? w[t.length] : ' ');
}

function startRun() {
  run.running = true;
  run.startT = performance.now();
  lastKeyT = run.startT;
  $('typing').classList.add('active');
  tickTimer = setInterval(tick, 200);
}
function elapsed() {
  if (!run.startT) return 0;
  return (run.done ? run.endT : performance.now()) - run.startT;
}
function tick() {
  if (run.src.timeLimit && elapsed() >= run.src.timeLimit * 1000) { finish(); return; }
  updateLive();
  updateTimer();
  if (run.src.kind === 'learn') renderDaily();
}

/* Strict input: the cursor only moves on the correct key. Each character
   (and each space) is scored once: right on the first try, or an error. */
function pressKey(c) {
  if (!run.running) startRun();
  const now = performance.now();
  if (run.lastPressT) run.cMs += Math.min(now - run.lastPressT, 1500); // long pauses count as 1.5 s
  run.lastPressT = now;
  run.presses++;
  if (run.src.kind === 'learn' && !run.lineStartT) {
    run.lineStartT = now;
    run.paceWpm = run.block === 'speed' ? computePace() : 0;
  }
  const w = run.words[run.wi], t = run.typed[run.wi];
  const pos = t.length;
  const exp = pos < w.length ? w[pos] : ' ';
  const k = posKey(run.wi, pos);
  const firstMiss = !run.errPos.has(k);
  if (c !== exp) {
    if (firstMiss) {
      run.errPos.add(k);
      run.bad++; run.cBad++;
      recordKey(exp, false);
      const pair = exp.toLowerCase() + '>' + c.toLowerCase();
      session.confuse[pair] = (session.confuse[pair] || 0) + 1;
      recordMistakeData(pos, w, exp, false, c);
    }
    flashKey(c, false);
    flashKey(exp, false);
    shakeWord();
    renderWord(run.wi);
    setMiss(true);
    updateLive();
    return;
  }
  if (firstMiss) { run.ok++; run.cOk++; recordKey(exp, true); recordMistakeData(pos, w, exp, true); } else lastKeyT = now;
  run.cChars++;
  flashKey(c, true);
  setMiss(false);
  if (exp === ' ') {
    run.wi++;
    run.typed[run.wi] = run.typed[run.wi] || '';
    renderWord(run.wi - 1);
    if (run.src.kind === 'learn') {
      if (run.wi > run.lines[run.lineIdx].end) finishLine();
      while (run.lines.length - run.lineIdx < 3) appendLine(true);
    } else {
      if (run.wi >= run.words.length && !run.src.timeLimit) { finish(); return; }
      if (run.src.timeLimit && run.wi > run.words.length - 20) extendWords();
    }
    updateTimer();
  } else {
    run.typed[run.wi] = t + c;
    renderWord(run.wi);
    if (run.src.wordLimit && run.wi === run.words.length - 1 && run.typed[run.wi] === w) { finish(); return; }
  }
  placeCaret();
  updateLive();
}
function typeSpace() {
  if (!run.running) return; // a space before the first letter does nothing
  pressKey(' ');
}
function setMiss(on) { $('typing').classList.toggle('miss', on); }
function shakeWord() {
  const el = wordEls[run.wi];
  if (!el) return;
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
}

/* One finished line in Learn mode */
function finishLine() {
  const line = run.lines[run.lineIdx];
  for (let i = line.start; i <= line.end; i++) {
    for (let j = 0; j <= run.words[i].length; j++) {
      if (run.errPos.has(posKey(i, j))) { addRecycle(run.words[i]); break; }
    }
  }
  if (run.cMs >= 500) {
    const res = {
      t: Date.now(),
      wpm: round1(run.cChars / 5 / (run.cMs / 60000)),
      acc: round1(run.cOk / Math.max(1, run.cOk + run.cBad) * 100),
      secs: round1(run.cMs / 1000),
      src: 'learn',
      pool: state.learn.phase,
    };
    state.history.push(res);
    if (state.history.length > 5000) state.history = state.history.slice(-5000);
    run.lastLine = res;
    session.lines++; session.chars += run.cChars; session.ms += run.cMs; session.ok += run.cOk; session.bad += run.cBad;
    if (run.block === 'speed' && run.paceWpm) {
      session.paceLines++;
      if (res.wpm >= run.paceWpm) session.paceBeat++;
    }
    addDaily(run.cMs);
    checkMilestones();
  }
  run.cChars = 0; run.cMs = 0; run.cOk = 0; run.cBad = 0;
  run.lineStartT = 0;
  run.lineIdx++;
  const before = { phase: state.learn.phase, u: state.learn.u };
  const unlocked = checkUnlock();
  const blockNow = currentBlock().id;
  const blockChanged = blockNow !== run.block;
  if (blockChanged) {
    run.block = blockNow;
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
  const upto = Math.min(run.wi, run.words.length);
  for (let i = 0; i < upto; i++) correct += run.words[i].length + 1;
  if (run.wi < run.words.length) correct += (run.typed[run.wi] || '').length;
  return { correct, all: run.presses };
}
function liveWpm() {
  if (run.src.kind === 'learn') {
    if (run.cMs >= 1500) return run.cChars / 5 / (run.cMs / 60000);
    return run.lastLine ? run.lastLine.wpm : 0;
  }
  const ms = elapsed();
  if (ms < 1000) return 0;
  return counts().correct / 5 / (ms / 60000);
}
function liveAcc() {
  if (run.src.kind === 'learn') {
    const n = run.cOk + run.cBad;
    if (n) return run.cOk / n * 100;
    return run.lastLine ? run.lastLine.acc : 100;
  }
  const n = run.ok + run.bad;
  return n ? (run.ok / n) * 100 : 100;
}

/* End of a Free practice test or the baseline */
function finish() {
  clearInterval(tickTimer);
  run.endT = run.src.timeLimit ? run.startT + run.src.timeLimit * 1000 : performance.now();
  run.done = true;
  run.running = false;
  $('typing').classList.remove('active');
  setMiss(false);
  const ms = elapsed();
  const c = counts();
  const res = {
    t: Date.now(),
    wpm: round1(c.correct / 5 / (ms / 60000)),
    acc: round1(liveAcc()),
    secs: round1(ms / 1000),
    src: run.src.kind,
    pool: run.src.pool,
  };
  const counted = c.correct >= 10;
  let outcome = null, prevAvg10 = null;
  if (counted) {
    prevAvg10 = state.history.length ? avg(state.history.slice(-10).map(h => h.wpm)) : null;
    state.history.push(res);
    if (run.src.kind === 'baseline') outcome = applyBaseline(res);
    checkMilestones();
  }
  save();
  run.result = res;
  run.outcome = outcome;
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
  const learn = state.learn;
  learn.target = Math.max(20, Math.min(50, Math.round(res.wpm * 0.75 / 5) * 5));
  let skipped = false;
  if (res.acc >= 92 && res.wpm >= 30 && learn.phase !== 'both') {
    learn.phase = 'both'; learn.u = ORDER.length; learn.newest = null; skipped = true;
  }
  state.baseline = { t: res.t, wpm: res.wpm, acc: res.acc };
  return { skipped, target: learn.target };
}

function showResults(res, outcome, counted, prevAvg10) {
  $('wordsWrap').hidden = true;
  const box = $('results');
  box.hidden = false;
  const isBase = run.src.kind === 'baseline';
  let verdict;
  if (!counted) {
    verdict = 'That run was too short to count. Type a few more words next time.';
  } else if (isBase) {
    verdict = outcome.skipped
      ? 'Your speed and accuracy are high enough to skip the one-hand phases: you go straight to real words with both hands.'
      : `You start with the left hand: ${spell(LETTERS.leftHome)}.`;
    verdict += ` Your key target is ${outcome.target} wpm: a key counts as learned after 50 presses, once you type it that fast with at most two misses in its last 30 presses.`;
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
        <span>characters</span><b>${run.ok + run.bad}</b>
        <span>missed first try</span><b>${run.bad}</b>
        <span>wrong key presses</span><b>${Math.max(0, run.presses - run.ok - run.bad)}</b>
      </div>
    </div>
    <p class="res-verdict">${verdict}</p>
    <div class="res-actions"><button class="btn primary" id="btnContinue">${primary} <kbd>Enter</kbd></button></div>`;
  $('btnContinue').addEventListener('click', continueAfter);
}
function continueAfter() {
  if (run.src.kind === 'baseline' && run.outcome) { state.settings.mode = 'learn'; save(); }
  restart();
}

/* =========================================================
   Speed block: a pace marker runs ahead at 10% above your recent average
   ========================================================= */
function computePace() {
  const recent = state.history.filter(h => h.src === 'learn').slice(-10);
  const base = recent.length ? avg(recent.map(h => h.wpm)) : state.learn.target;
  return Math.round(Math.max(state.learn.target, base) * 1.1);
}
function paceFrame() {
  requestAnimationFrame(paceFrame);
  const el = $('pace');
  if (!el) return;
  if (!run.src || run.src.kind !== 'learn' || run.block !== 'speed' || !run.lineStartT || !run.running || view !== 'train') { el.hidden = true; return; }
  const line = run.lines[run.lineIdx];
  if (!line) { el.hidden = true; return; }
  let chars = (performance.now() - run.lineStartT) / 60000 * run.paceWpm * 5;
  let i = line.start;
  while (i < line.end && chars > run.words[i].length + 1) { chars -= run.words[i].length + 1; i++; }
  const w = wordEls[i];
  if (!w) return;
  const j = Math.min(Math.floor(chars), run.words[i].length);
  const spans = w.children;
  const boxR = $('words').getBoundingClientRect();
  const atEnd = j >= spans.length;
  const r = spans[atEnd ? spans.length - 1 : j].getBoundingClientRect();
  el.style.left = ((atEnd ? r.right : r.left) - boxR.left) + 'px';
  el.style.top = (r.top - boxR.top) + 'px';
  el.hidden = false;
}

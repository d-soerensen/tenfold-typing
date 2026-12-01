'use strict';

/* =========================================================
   Meter, strip, labels
   ========================================================= */
function renderDaily() {
  const f = (todayMs() + (run.cMs || 0)) / goalMs();
  const b = currentBlock(run.cMs || 0);
  let edge = 0;
  $('dailyBar').innerHTML = BLOCKS.map(bl => {
    const fill = Math.max(0, Math.min(1, (f - edge) / bl.share));
    edge += bl.share;
    return `<div class="db-seg${bl.id === b.id ? ' now' : ''}" style="--share:${bl.share};--fill:${fill.toFixed(3)}" title="${bl.name}"><i></i></div>`;
  }).join('');
  const done = fmtTime(Math.min(todayMs() + (run.cMs || 0), goalMs() * 9));
  const streak = streakNow();
  let text = `Today: <b>${b.name}</b>, ${b.how}. ${done} of ${state.learn.goalMin}:00.`;
  if (b.id === 'speed' && session.paceLines) text += ` Pace beaten on ${session.paceBeat} of ${session.paceLines} lines.`;
  if (streak) text += ` Streak: ${streak} ${streak === 1 ? 'day' : 'days'}.`;
  const r = rolling(), nm = nextMilestone();
  if (r && nm) text += ` Next milestone ${nm} wpm, your average ${Math.round(r.wpm)}.`;
  $('dailyText').innerHTML = text;
}

function updateLive(final) {
  const wpm = final && run.result ? run.result.wpm : liveWpm();
  const acc = final && run.result ? run.result.acc : liveAcc();
  $('mWpm').textContent = Math.round(wpm);
  $('mAcc').textContent = round1(acc);
}
function updateTimer() {
  const el = $('timer');
  if (!run.src) return;
  if (run.done) el.textContent = '';
  else if (run.src.kind === 'learn') el.textContent = fmtTime(session.ms + run.cMs);
  else if (run.src.timeLimit) el.textContent = Math.max(0, run.src.timeLimit - Math.floor(elapsed() / 1000));
  else el.textContent = `${Math.min(run.wi, run.words.length)}/${run.words.length}`;
}
function setDelta(el, v, ref, suffix = '') {
  el.textContent = v == null ? '–' : fmt(v) + suffix;
  el.classList.remove('up', 'down');
  if (v != null && ref && Math.abs(v - ref) >= 0.5) el.classList.add(v > ref ? 'up' : 'down');
}
function updateStatic() {
  const history = state.history;
  const has = history.length > 0;
  const last = history[history.length - 1];
  const wAll = avg(history.map(h => h.wpm)), aAll = avg(history.map(h => h.acc));
  $('mWpmLast').textContent = has ? fmt(last.wpm) : '–';
  setDelta($('mWpmAvg10'), has ? avg(history.slice(-10).map(h => h.wpm)) : null, wAll);
  $('mWpmAvg').textContent = has ? fmt(wAll) : '–';
  $('mWpmBest').textContent = has ? fmt(Math.max(...history.map(h => h.wpm))) : '–';
  $('mAccLast').textContent = has ? fmt(last.acc) + '%' : '–';
  setDelta($('mAccAvg10'), has ? avg(history.slice(-10).map(h => h.acc)) : null, aAll, '%');
  $('mAccAvg').textContent = has ? fmt(aAll) + '%' : '–';
  $('mTests').textContent = history.length;
}
function updateModeBar() {
  const mode = state.settings.mode;
  $('baselineBanner').hidden = !!state.baseline || mode === 'baseline';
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
  const st = state.keys[c];
  if (!st || !st.ms) return `${c.toUpperCase()}: not typed yet`;
  return `${c.toUpperCase()}: ${keyDetail(c)}`;
}
function renderStrip() {
  const learnMode = state.settings.mode === 'learn';
  const active = activeKeys();
  ORDER.forEach(c => [keyEls[c], keyEls[c + '2']].forEach(el => el && el.classList.toggle('locked', learnMode && !active.includes(c))));
  if (!learnMode) return;
  renderDaily();
  const learn = state.learn;
  const focus = focusKey(active);
  const list = learn.phase === 'left' ? LEFT_ORDER : learn.phase === 'right' ? RIGHT_ORDER : KB_LETTERS;
  $('stripKeys').innerHTML = list.map(c => {
    const on = active.includes(c);
    const p = on ? keyProgress(c) : 0;
    const cls = !on ? 'locked' : atTarget(c) ? 'mastered' : 'on';
    return `<span class="ks ${cls}${on && c === focus ? ' focus' : ''}" style="--p:${p.toFixed(2)}" title="${keyTitle(c)}"><b>${c.toUpperCase()}</b><i></i></span>`;
  }).join('');
  const done = active.filter(atTarget).length;
  let label = `<b>${PHASES[learn.phase]}</b>: ${done} of ${active.length} keys at ${learn.target} wpm. Focus: <b>${focus.toUpperCase()}</b>`;
  const set = active.join('');
  const drills = [
    ...topConfusions(set, 2).map(([a, c]) => `${a.toUpperCase()}/${c.toUpperCase()} mix-ups`),
    ...weakBigrams(set, 3).filter(bg => !bg.includes(' ')).map(bg => `“${bg}”`),
  ];
  if (drills.length) label += `. Drilling ${drills.join(', ')}`;
  if (learn.phase === 'both' && learn.punct) label += '. Capitals and punctuation on';
  $('stripLabel').innerHTML = label;
  const sw = session.ms ? session.chars / 5 / (session.ms / 60000) : 0;
  const sa = session.ok + session.bad ? session.ok / (session.ok + session.bad) * 100 : 0;
  $('sessionInfo').textContent = session.lines
    ? `This session: ${session.lines} lines, ${Math.round(sw)} wpm, ${round1(sa)}%`
    : 'Start typing; your session stats show up here.';
}
function updatePill() {
  const learn = state.learn;
  const n = learn.phase === 'both' ? ORDER.length : learn.u;
  $('coursePill').innerHTML = `${PHASES[learn.phase]}: <b>${n} of ${ORDER.length} keys</b>`;
}

let toastTimer;
function toast(msg, ms = 3200) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

'use strict';

/* =========================================================
   Keys view
   ========================================================= */
function renderKeys() {
  const learn = state.learn;
  const active = activeKeys();
  const focus = focusKey(active);
  const phaseIdx = { left: 0, right: 1, both: 2 }[learn.phase];
  const rightStart = RIGHT_ORDER.slice(0, RIGHT_START);
  const noVowels = !rightStart.some(c => 'aeiou'.includes(c));
  const sections = [
    ['Left hand', LEFT_ORDER, 'Only the left-hand keys you have unlocked: random letter groups at first, real words as soon as there are enough of them.'],
    ['Right hand', RIGHT_ORDER, 'Same idea for the right hand.' + (noVowels ? ` ${spell(rightStart)} have no vowels between them, so the first lines are letter groups only.` : '')],
    ['Both hands', null, 'Real words with every key, weighted toward your weakest keys. Once every key is at target, capitals and punctuation join in.'],
  ];
  $('keyPhases').innerHTML = sections.map(([title, keys, why], si) => {
    const cls = si < phaseIdx ? 'done' : si === phaseIdx ? 'current' : 'locked';
    const status = si < phaseIdx ? 'Done' : si === phaseIdx ? 'You are here' : 'Locked';
    const cards = keys ? `<div class="key-cards">${keys.map(c => {
      const unlocked = ORDER.indexOf(c) < learn.u || learn.phase === 'both';
      const st = state.keys[c];
      const p = unlocked ? keyProgress(c) : 0;
      const cardClass = !unlocked ? 'locked' : atTarget(c) ? 'mastered' : '';
      const stText = !unlocked ? 'Locked' : atTarget(c) ? (p >= 1 ? 'At target' : 'Learned, slipping') : 'Learning';
      const detail = keyDetail(c);
      return `<div class="kc ${cardClass}${active.includes(c) && c === focus ? ' focus' : ''}" style="--p:${p.toFixed(2)}">
        <div class="kc-top"><span class="c">${c.toUpperCase()}</span><span class="st">${stText}</span></div>
        <div class="bar"><i></i></div>
        <div class="d">${FINGER_NAME[FINGER_OF[c]]}</div>
        <div class="d">${detail}</div>
      </div>`;
    }).join('')}</div>` : '';
    return `<section class="phase ${cls}"><div class="phase-head"><h2>${title}</h2><span class="ph-status">${status}</span></div><p class="why">${why}</p>${cards}</section>`;
  }).join('');
  const b = state.baseline;
  $('baselineText').textContent = b && b.wpm != null
    ? `Baseline on ${new Date(b.t).toLocaleDateString()}: ${fmt(b.wpm)} wpm at ${fmt(b.acc)}%.`
    : 'No baseline test yet. It sets your key target and can skip the one-hand phases.';
  $('btnRetakeBaseline').textContent = b && b.wpm != null ? 'Retake baseline test' : 'Take baseline test';
  $('optTarget').value = String(learn.target);
  $('optGoal').value = String(learn.goalMin);
}
$('optGoal').addEventListener('change', e => {
  state.learn.goalMin = parseInt(e.target.value, 10);
  save(); e.target.blur(); renderStrip();
});
(function fillTargets() {
  const sel = $('optTarget');
  for (let v = 15; v <= 80; v += 5) sel.add(new Option(String(v), String(v)));
})();
$('optTarget').addEventListener('change', e => {
  state.learn.target = parseInt(e.target.value, 10);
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
  state.learn = freshLearn(state.learn.target, state.learn.goalMin);
  save(); renderKeys(); updatePill(); restart();
});

'use strict';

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
  document.body.classList.toggle('in-setup', v === 'setup');
  if (v === 'setup') openSetup();
}
document.querySelectorAll('.nav-btn').forEach(b => b.addEventListener('click', () => { b.blur(); showView(b.dataset.view); }));
document.querySelectorAll('#modeSeg button').forEach(b => b.addEventListener('click', () => {
  b.blur();
  state.settings.mode = b.dataset.mode; save(); restart();
}));
[['optPool', 'pool'], ['optLen', 'len']].forEach(([id, k]) => {
  $(id).addEventListener('change', e => { state.settings[k] = e.target.value; save(); e.target.blur(); restart(); });
});
function startBaseline(e) {
  if (e) e.currentTarget.blur();
  state.settings.mode = 'baseline';
  save();
  showView('train');
  restart();
}
$('btnBaseline').addEventListener('click', startBaseline);
$('btnRetakeBaseline').addEventListener('click', startBaseline);
$('btnSkipBaseline').addEventListener('click', e => {
  e.currentTarget.blur();
  state.baseline = { skipped: true, t: Date.now() };
  state.settings.mode = 'learn';
  save();
  restart();
});
$('optPunct').addEventListener('change', e => { state.settings.punct = e.target.checked; save(); e.target.blur(); restart(); });
const applyKb = () => { $('keyboard').classList.toggle('hidden', !state.settings.kb); $('fingerHint').hidden = !state.settings.kb; };
$('optKb').addEventListener('change', e => { state.settings.kb = e.target.checked; save(); applyKb(); e.target.blur(); });
$('optHeat').addEventListener('change', e => { state.settings.heat = e.target.checked; save(); paintHeat(); e.target.blur(); });
(function fillBoardOptions() {
  for (const id of ['optLocale', 'setupLocale']) Object.entries(LAYOUTS).forEach(([v, l]) => $(id).add(new Option(l.name, v)));
  for (const id of ['optBoard', 'setupBoard']) Object.entries(BOARDS).forEach(([v, name]) => $(id).add(new Option(name, v)));
})();
[['optLocale', 'locale'], ['optBoard', 'board']].forEach(([id, k]) => {
  $(id).addEventListener('change', e => {
    const lettersBefore = ORDER.join('');
    state.settings[k] = e.target.value;
    e.target.blur();
    buildKeyboard();
    // a layout that moves letters changes the course and the practice text
    if (ORDER.join('') !== lettersBefore) { fitCourseToLayout(); labelKeyDrills(); save(); restart(); } else save();
    paintHeat(); renderStrip(); placeCaret();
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
    if (state.settings.mode === 'baseline') { state.settings.mode = 'learn'; save(); }
    restart(); return;
  }
  if (run.done) {
    if (e.key === 'Enter') { e.preventDefault(); continueAfter(); }
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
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

/* The key-drill options name their letters, which depend on the layout */
function labelKeyDrills() {
  const labels = {
    kLeftHome: 'Left: ' + spell(LETTERS.leftHome),
    kLeftTop: 'Left: ' + spell(LETTERS.leftTop) + ' + home',
    kLeftBottom: 'Left: ' + spell(LETTERS.leftBottom) + ' + home',
    kRightHome: 'Right: ' + spell(LETTERS.rightHome),
    kRightTop: 'Right: ' + spell(LETTERS.rightTop) + ' + home',
    kRightBottom: 'Right: ' + spell(LETTERS.rightBottom) + ' + home',
  };
  for (const [value, text] of Object.entries(labels)) $('optPool').querySelector('option[value="' + value + '"]').textContent = text;
}

function refreshAll() {
  $('optPool').value = state.settings.pool;
  $('optLen').value = state.settings.len;
  $('optPunct').checked = state.settings.punct;
  $('optKb').checked = state.settings.kb;
  $('optHeat').checked = state.settings.heat;
  $('optLocale').value = state.settings.locale;
  $('optBoard').value = state.settings.board;
  buildKeyboard();
  fitCourseToLayout();
  labelKeyDrills();
  applyKb();
  paintHeat();
  updateStatic();
  updatePill();
  restart();
  showView(state.onboarded ? view : 'setup');
}

buildKeyboard();
requestAnimationFrame(paceFrame);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeCaret);
refreshAll();

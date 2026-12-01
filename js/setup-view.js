'use strict';

/* =========================================================
   Setup view: shown on the first visit. The visitor confirms their key
   layout, keyboard and daily goal, then lands on the Train view.
   ========================================================= */

/* The physical key (KeyboardEvent.code) behind each position of a layout row */
const ROW_CODES = {
  num: 'Backquote Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal',
  top: 'KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Backslash',
  home: 'KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote Backslash',
  bottom: 'KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash',
  extra: 'IntlBackslash',
};
const MIN_LAYOUT_SCORE = 30; // of about 48 keys; below this the match is not trusted
const LANGUAGE_LAYOUT = {
  da: 'dk', nb: 'no', nn: 'no', no: 'no', sv: 'se', fi: 'se', de: 'de', fr: 'fr', es: 'es',
  'en-gb': 'uk', 'en-ie': 'uk', 'fr-ca': 'us', 'fr-ch': 'de',
};

/* How many keys of a layout produce the character the browser reports for them */
function layoutScore(id, layoutMap) {
  let score = 0;
  for (const [row, codes] of Object.entries(ROW_CODES)) {
    if (!LAYOUTS[id][row]) continue;
    const keys = parseRow(LAYOUTS[id][row]);
    codes.split(' ').forEach((code, i) => { if (keys[i] && layoutMap.get(code) === keys[i][0]) score++; });
  }
  return score;
}
function layoutFromLanguage() {
  for (const language of navigator.languages || [navigator.language || '']) {
    const tag = language.toLowerCase();
    const id = LANGUAGE_LAYOUT[tag] || LANGUAGE_LAYOUT[tag.split('-')[0]];
    if (id) return id;
    if (tag.startsWith('en')) return 'us';
  }
  return null;
}
/* Best guess at the visitor's key layout. Chromium browsers can report which
   character each key types; elsewhere the browser language has to do.
   Resolves to { id, exact } or null. */
async function detectLayout() {
  try {
    if (navigator.keyboard && navigator.keyboard.getLayoutMap) {
      const layoutMap = await navigator.keyboard.getLayoutMap();
      const best = Object.keys(LAYOUTS)
        .map(id => ({ id, score: layoutScore(id, layoutMap) }))
        .sort((a, b) => b.score - a.score)[0];
      if (best.score >= MIN_LAYOUT_SCORE) return { id: best.id, exact: true };
    }
  } catch (e) { /* not allowed here: fall back to the language */ }
  const id = layoutFromLanguage();
  return id ? { id, exact: false } : null;
}

let setupChosen = false; // the visitor picked a layout themselves, so detection must not override it

/* Redraw the keyboard as a plain preview: no next-key highlight, no locked keys */
function previewKeyboard() {
  buildKeyboard();
  fitCourseToLayout();
  showNextKey(null);
}
function openSetup() {
  $('setupPreview').appendChild($('keyboard')); // borrow the Train view's keyboard as the preview
  $('keyboard').classList.remove('hidden', 'heat');
  $('setupLocale').value = state.settings.locale;
  $('setupBoard').value = state.settings.board;
  $('setupGoal').value = String(state.learn.goalMin);
  previewKeyboard();
  if (setupChosen) return;
  detectLayout().then(found => {
    if (!found || setupChosen || view !== 'setup') return;
    state.settings.locale = found.id;
    $('setupLocale').value = found.id;
    $('setupNote').textContent = found.exact
      ? 'The key layout was read from your keyboard settings. Change it if it looks wrong.'
      : 'The key layout is a guess from your browser language. Check that it matches your keyboard.';
    previewKeyboard();
  });
}
$('setupLocale').addEventListener('change', e => {
  setupChosen = true;
  state.settings.locale = e.target.value;
  $('setupNote').textContent = '';
  previewKeyboard();
});
$('setupBoard').addEventListener('change', e => {
  state.settings.board = e.target.value;
  previewKeyboard();
});
$('btnSetupDone').addEventListener('click', () => {
  state.learn.goalMin = parseInt($('setupGoal').value, 10);
  state.onboarded = true;
  save();
  $('fingerHint').after($('keyboard')); // give the keyboard back to the Train view
  view = 'train';
  refreshAll();
});

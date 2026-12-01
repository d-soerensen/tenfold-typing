# Tenfold Typing

A touch-typing trainer that runs entirely in your browser. It teaches ten-finger typing one key at a time, watches which keys and letter pairs you get wrong, and builds every practice line around them.

No account, no install, no build step. Your progress stays in your own browser.

![Learn mode: a practice line, a coaching tip and the on-screen keyboard](docs/screenshots/learn.png)

## Try it

One line downloads it into a `tenfold-typing` folder and opens it in your browser. Nothing is installed and nothing else is needed: it uses git if you have it, and otherwise fetches the project as a plain archive.

macOS, Linux, WSL or Git Bash:

```bash
curl -fsSL https://raw.githubusercontent.com/d-soerensen/tenfold-typing/main/start.sh | sh
```

Windows (works in both Command Prompt and PowerShell):

```powershell
powershell -c "irm https://raw.githubusercontent.com/d-soerensen/tenfold-typing/main/start.ps1 | iex"
```

Run the same line again later to update and reopen it.

You can also do it by hand: download or clone the repository and open `index.html` in a browser.

If you prefer to serve it over HTTP:

```bash
python3 -m http.server 8765
```

Then visit `http://localhost:8765`.

The app is plain static files, so it can also be hosted as-is on GitHub Pages or any other static host.

## How it works

### First visit

The first time you open it, Tenfold asks which key layout and keyboard you type on and how long you want to practise each day. The key layout is pre-selected: Chromium browsers (Chrome, Edge) can report which character each key types, and in other browsers it is guessed from the browser language. The keyboard size cannot be detected, so pick the one that looks like yours. **Start training** takes you to the practice page.

![The first-visit setup screen](docs/screenshots/setup.png)

### Learn mode

Learn mode is one endless stream of practice lines. You start with five keys on the left hand (`F D S A G`). A new key unlocks once every key you already have is learned, and the course runs left hand first, then right hand, then both together.

A key counts as learned when all three are true:

- you have pressed it at least 50 times,
- you missed it at most twice in its last 30 presses (93% first-try accuracy),
- you reach it at your target speed.

Every line leans on your newest and weakest keys. The trainer also tracks:

- **Mix-ups**, such as pressing `F` when you meant `D`. The next lines drill the two keys side by side.
- **Weak letter pairs**, such as the move from `G` to `E`.
- **Missed words**, which come back a few lines later.

A wrong key never moves the cursor, so you always end up typing the right thing. Letters you missed on the first try turn red.

Short coaching tips appear under the text when your typing shows a pattern: a repeated mix-up, slipping accuracy, a long pause before one key, or a run of clean lines that says you can push the speed.

### The daily session

Each day has a goal (15 minutes by default) split into four blocks:

| Block | Share | What you type |
| --- | --- | --- |
| Warm-up | 13% | Easy lines on keys you already know |
| Focus | 40% | Your newest and weakest keys |
| Speed | 27% | Known keys, racing a pace marker set 10% above your recent average |
| Real text | 20% | Whole words at a steady rhythm |

Finishing the goal extends your streak. Anything after that is extra practice on your weakest keys.

### Baseline test

A 60-second test of common words sets your key target speed (75% of your result, between 20 and 50 wpm). If you already type at 30 wpm or more with at least 92% accuracy, it skips the one-hand phases and puts you straight into real words with both hands.

![Baseline test result](docs/screenshots/baseline-result.png)

### Your keys

The Keys view shows every key's progress toward "learned", which finger it belongs to, and where you are in the course. You can change the target speed and daily goal here, unlock the next key by hand, or restart the course.

![Keys view with per-key progress](docs/screenshots/keys.png)

### Free practice

Fixed tests by time (15, 30 or 60 seconds) or length (10, 25 or 50 words). Pick the word pool: the top 200 or 1000 common words, a single row, one hand, alternating hands, your own weak keys, or random-letter drills for a group of keys. Capitals and punctuation are optional.

![Free practice with capitals and punctuation](docs/screenshots/practice.png)

### Keyboards and heatmap

The on-screen keyboard colours each key by the finger that owns it and highlights the next key to press. It supports:

- **Layouts:** English (US and UK), Danish, Norwegian, Swedish / Finnish, German (QWERTZ), French (AZERTY), Spanish, Dvorak and Colemak
- **Keyboards:** full size with numpad, tenkeyless, 75% (close to most laptops), 65%, 60%, and a split Alice 65%

The course follows the layout you pick: keys unlock outward from that layout's home row, and the row and hand drills use the letters that sit there. The practice words are English in every layout, so national letters such as `ä`, `ñ` or `ø` are shown on the keyboard but not drilled.

Turn on the heatmap to see your first-try accuracy on every key.

![Split Alice keyboard with the accuracy heatmap on](docs/screenshots/split-heatmap.png)

### Stats

Totals, speed milestones, speed and accuracy over your last 100 lines and tests, and your weakest keys. A milestone counts once your average over the last 20 lines or tests of real words with both hands reaches it at 92% accuracy or better.

![Stats view with milestones and charts](docs/screenshots/stats.png)

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Tab` | Fresh lines in Learn mode, or restart the test |
| `Enter` | Continue after a test |
| `Esc` | Cancel the baseline test |

## Your data

Everything is stored in your browser's `localStorage` under the key `tenfold.v1`. Nothing is sent to a server. Use **Stats → Export progress** to save a backup file and **Import progress** to restore it or move it to another browser.

The page loads two fonts (Figtree and IBM Plex Mono) from Google Fonts. Without a connection it falls back to system fonts and keeps working.

## Project layout

There is no framework and no build. `index.html` loads plain scripts in order; they share one global scope, which is what lets the page run straight from disk.

| File | What it holds |
| --- | --- |
| `index.html`, `style.css` | Markup and styles |
| `start.sh`, `start.ps1` | The one-line download-and-open scripts |
| `js/words.js` | The English word lists |
| `js/util.js` | Small shared helpers |
| `js/pools.js` | Word pools and random-letter drills for Free practice |
| `js/keyboard.js` | Keyboard layouts and shapes, and the on-screen keyboard |
| `js/keystats.js` | Per-key statistics, mix-ups and weak letter pairs |
| `js/course.js` | Key unlock order, daily session blocks, speed milestones |
| `js/state.js` | Saved state: defaults, loading and saving |
| `js/lines.js` | The practice line generator |
| `js/engine.js` | The typing engine, test results and the pace marker |
| `js/tips.js` | Coaching tips |
| `js/train-view.js`, `js/keys-view.js`, `js/stats-view.js` | The three views |
| `js/setup-view.js` | The first-visit setup screen and key layout detection |
| `js/main.js` | Navigation, settings, keyboard input and startup |

## Contributing

Issues and pull requests are welcome. Two easy places to start:

- **A new keyboard layout:** add an entry to `LAYOUTS` in `js/keyboard.js`. A layout is four lines of text, one per row of keys; the unlock order and the drills are worked out from it.
- **More words:** extend the lists in `js/words.js`.

## License

[MIT](LICENSE). You may use, copy, modify and distribute this project freely, as long as the copyright notice stays with it.

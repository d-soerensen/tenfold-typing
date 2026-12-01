#!/bin/sh
# Get Tenfold Typing and open it in your browser (macOS, Linux, WSL, Git Bash):
#
#   curl -fsSL https://raw.githubusercontent.com/d-soerensen/tenfold-typing/main/start.sh | sh
#
# It downloads the project into ./tenfold-typing (or updates the copy that is
# already there) and opens index.html. Nothing is installed: git is used when
# you have it, otherwise the project is fetched as a plain archive.
set -e

REPO="${TENFOLD_REPO:-https://github.com/d-soerensen/tenfold-typing.git}"
ARCHIVE="${TENFOLD_ARCHIVE:-https://github.com/d-soerensen/tenfold-typing/archive/refs/heads/main.tar.gz}"
DIR="${TENFOLD_DIR:-tenfold-typing}"

have() { command -v "$1" >/dev/null 2>&1; }
is_copy() { [ -f "$1/index.html" ] && [ -f "$1/js/engine.js" ]; }

# Fetch the archive and unpack it into $DIR, over an older copy if there is one
download() {
  have tar || { echo "Cannot unpack the download: the 'tar' command is missing." >&2; return 1; }
  mkdir -p "$DIR"
  if have curl; then curl -fsSL "$ARCHIVE" | tar -xz -C "$DIR" --strip-components=1 2>/dev/null
  elif have wget; then wget -qO- "$ARCHIVE" | tar -xz -C "$DIR" --strip-components=1 2>/dev/null
  else echo "Cannot download: neither 'curl' nor 'wget' is available." >&2; return 1
  fi
  is_copy "$DIR"
}

if is_copy .; then
  DIR=. # already inside a copy
elif [ -d "$DIR/.git" ] && have git; then
  git -C "$DIR" pull --ff-only --quiet || echo "Could not update; opening the copy you already have."
elif is_copy "$DIR"; then
  download || echo "Could not update; opening the copy you already have."
elif [ -e "$DIR" ]; then
  echo "'$DIR' already exists and is not a copy of Tenfold Typing. Run this from another folder." >&2
  exit 1
elif have git; then
  git clone --depth 1 --quiet "$REPO" "$DIR"
else
  download || { rmdir "$DIR" 2>/dev/null || true; echo "The download failed. Check your internet connection and try again." >&2; exit 1; }
fi

PAGE="$(cd "$DIR" && pwd)/index.html"
case "$(uname -s)" in
  Darwin) open "$PAGE" ;;
  MINGW*|MSYS*|CYGWIN*) cmd.exe //c start "" "$(cygpath -w "$PAGE")" ;;
  *)
    if have wslview; then wslview "$PAGE"
    elif have xdg-open; then xdg-open "$PAGE" >/dev/null 2>&1 &
    else echo "Could not find a way to open your browser. Open the file below yourself."
    fi ;;
esac
echo "Tenfold Typing: $PAGE"

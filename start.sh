#!/bin/sh
# Get Tenfold Typing and open it in your browser (macOS, Linux, WSL, Git Bash):
#
#   curl -fsSL https://raw.githubusercontent.com/d-soerensen/tenfold-typing/main/start.sh | sh
#
# It clones the repository into ./tenfold-typing (or updates the copy that is
# already there) and opens index.html. Nothing else is installed.
set -e

REPO="${TENFOLD_REPO:-https://github.com/d-soerensen/tenfold-typing.git}"
DIR="${TENFOLD_DIR:-tenfold-typing}"

if [ -f index.html ] && [ -f js/engine.js ]; then
  DIR=. # already inside a copy
else
  command -v git >/dev/null 2>&1 || { echo "git is needed to download Tenfold Typing: https://git-scm.com/downloads" >&2; exit 1; }
  if [ -d "$DIR/.git" ]; then
    git -C "$DIR" pull --ff-only --quiet || echo "Could not update; opening the copy you already have."
  elif [ -e "$DIR" ]; then
    echo "'$DIR' already exists and is not a copy of Tenfold Typing. Run this from another folder." >&2
    exit 1
  else
    git clone --depth 1 --quiet "$REPO" "$DIR"
  fi
fi

PAGE="$(cd "$DIR" && pwd)/index.html"
case "$(uname -s)" in
  Darwin) open "$PAGE" ;;
  MINGW*|MSYS*|CYGWIN*) cmd.exe //c start "" "$(cygpath -w "$PAGE")" ;;
  *)
    if command -v wslview >/dev/null 2>&1; then wslview "$PAGE"
    elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$PAGE" >/dev/null 2>&1 &
    else echo "Could not find a way to open your browser."
    fi ;;
esac
echo "Tenfold Typing: $PAGE"

#!/usr/bin/env bash
# Builds the installable package: dist/com.ambient.home_<version>_all.ipk
# Needs Node.js. Run from anywhere: bash tools/build.sh
set -euo pipefail
cd "$(dirname "$0")/.."

# 1. List the photos and videos in photos/ for the slideshow.
{
  echo "// Made by tools/build.sh from the pictures and videos in this folder. Leave it empty to show samples."
  printf 'window.HOME_PHOTOS = ['
  sep=''
  while IFS= read -r f; do
    name=${f#photos/}
    printf '%s\n  "photos/%s"' "$sep" "$(printf '%s' "$name" | sed 's/\\/\\\\/g; s/"/\\"/g')"
    sep=','
  done < <(find photos -maxdepth 1 -type f \( -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.png' -o -iname '*.webp' -o -iname '*.mp4' -o -iname '*.m4v' -o -iname '*.webm' \) | LC_ALL=C sort)
  [ -n "$sep" ] && printf '\n'
  echo '];'
} > photos/list.js
echo "Photos: $(grep -c '"photos/' photos/list.js || true)"

# 2. Package it with LG's command-line tools.
mkdir -p dist
npx --yes -p @webos-tools/cli ares-package --no-minify . -o dist -e dist -e docs -e tools -e node_modules -e README.md
ls -1 dist/*.ipk

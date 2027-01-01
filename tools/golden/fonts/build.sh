#!/usr/bin/env bash
# Builds the golden runs' pinned fonts (fonts.mjs): each Noto font (and JetBrains Mono), from Google Fonts' own repo,
# cut down to the characters in chars.txt, as woff2. Run it again after adding characters to chars.txt (the golden
# run names any it draws that aren't there), then retake the baselines. Needs fonttools and brotli:
#   python3 -m venv /tmp/ft && /tmp/ft/bin/pip install fonttools brotli && PATH=/tmp/ft/bin:$PATH tools/golden/fonts/build.sh
# (The emoji are COLRv1, which Chromium draws itself: its SVG copies are dropped.) All of them are under the SIL Open Font License 1.1 (OFL.txt).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
src="$(mktemp -d)"
trap 'rm -rf "$src"' EXIT
G=https://github.com/google/fonts/raw/main/ofl
fetch() { curl -sSfL -o "$src/$2" "$G/$1"; }
fetch 'notosans/NotoSans%5Bwdth,wght%5D.ttf' sans.ttf
fetch 'notocoloremoji/NotoColorEmoji-Regular.ttf' emoji.ttf
fetch 'notosanssymbols/NotoSansSymbols%5Bwght%5D.ttf' symbols.ttf
fetch 'notosanssymbols2/NotoSansSymbols2-Regular.ttf' symbols2.ttf
fetch 'notosansmath/NotoSansMath-Regular.ttf' math.ttf
fetch 'jetbrainsmono/JetBrainsMono%5Bwght%5D.ttf' mono.ttf
fetch 'notosans/OFL.txt' OFL.txt
# (Noto Sans held at its normal width: only its weight axis kept)
fonttools varLib.instancer -q -o "$src/sans-w.ttf" "$src/sans.ttf" wdth=100
mv "$src/sans-w.ttf" "$src/sans.ttf"
text="$(cut -f2 "$here/chars.txt" | tr -d '\n')"
for f in sans emoji symbols symbols2 math mono; do
  pyftsubset "$src/$f.ttf" --text="$text" --unicodes='U+0020,U+00A0,U+FE0F' --layout-features='*' --drop-tables+=SVG --flavor=woff2 --output-file="$here/$f.woff2"
done
cp "$src/OFL.txt" "$here/OFL.txt"
ls -l "$here"/*.woff2

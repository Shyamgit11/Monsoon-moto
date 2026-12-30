#!/bin/sh
# Rebuilds the two upload zips in store/web from www/. Needs zip and python3.
set -e
cd "$(dirname "$0")/.."
out="$PWD/store/web"; tmp=$(mktemp -d)
cp -r www "$tmp/web"; rm -f "$tmp/web/native.js"; cp -r "$tmp/web" "$tmp/crazy"
cp portals/crazygames.js "$tmp/crazy/js/boot.js"
python3 - "$tmp/crazy/index.html" <<'P'
import sys
f = sys.argv[1]; s = open(f, encoding='utf-8').read(); a = '<script type="module" src="js/main.js"></script>'
assert s.count(a) == 1
open(f, 'w', encoding='utf-8').write(s.replace(a, '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>\n<script type="module" src="js/boot.js"></script>'))
P
rm -f "$out/monsoon-moto-web.zip" "$out/monsoon-moto-crazygames.zip"
(cd "$tmp/web" && zip -qr "$out/monsoon-moto-web.zip" .); (cd "$tmp/crazy" && zip -qr "$out/monsoon-moto-crazygames.zip" .)
rm -rf "$tmp"

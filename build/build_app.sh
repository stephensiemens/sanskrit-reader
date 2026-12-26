#!/bin/bash
# Build one text's page program from the shared reader and the text's own files.
#   build_app.sh <TEXT_DIR> <N> <OUT_DIR>
# TEXT_DIR holds:  text.json (prefix, header), head.js (settings, chapters, home page, styles), about.js (Documentation),
#                  release.json (versions of the data files), stats.json (numbers for the Documentation page; optional).
# Writes OUT_DIR/<prefix>_app.js and OUT_DIR/<prefix>-app-vN.txt (one English header line, then the program, base64).
# The program is self-contained: the page needs nothing but this file and the text's data files.
set -e
TEXT=$(cd "$1" && pwd); N=$2; OUT=$3; HERE=$(cd "$(dirname "$0")/.." && pwd)
mkdir -p "$OUT"
PREFIX=$(python3 -c "import json,sys; print(json.load(open(sys.argv[1]))['prefix'])" "$TEXT/text.json")
JS="$OUT/${PREFIX}_app.js"
cat "$TEXT/head.js" "$HERE/reader/part_translit.js" "$HERE/reader/v4_data.js" "$HERE/reader/part_words.js" \
    "$TEXT/about.js" "$HERE/reader/part_tools.js" "$HERE/reader/v4_wiring.js" > "$JS"
python3 - "$TEXT" "$JS" <<'PY'
import json, re, sys, os
text, js = sys.argv[1], sys.argv[2]
r = json.load(open(os.path.join(text, 'release.json'))); s = open(js).read()
v = '{' + ', '.join(f'{k}: {r[k]}' for k in ('words', 'dict', 'eds', 'changes', 'senses', 'index', 'alltext', 'mwfull', 'tr') if k in r) + ' }'
s = re.sub(r'/\*VERSIONS\*/\{[^}]*\}', '/*VERSIONS*/' + v, s)
sp = os.path.join(text, 'stats.json')
st = json.load(open(sp)) if os.path.exists(sp) else {}
st['date'] = r.get('date', '')
s = s.replace('/*STATS*/{}', '/*STATS*/' + json.dumps(st, ensure_ascii=False))
open(js, 'w').write(s)
PY
node -e "new Function(require('fs').readFileSync(process.argv[1],'utf8'))" "$JS"
HEADER=$(python3 -c "import json,sys; print(json.load(open(sys.argv[1]))['header'].replace('{N}', sys.argv[2]))" "$TEXT/text.json" "$N")
{ echo "$HEADER"; base64 -w 0 "$JS"; echo; } > "$OUT/${PREFIX}-app-v$N.txt"
ls -la "$OUT/${PREFIX}-app-v$N.txt"; sha256sum "$OUT/${PREFIX}-app-v$N.txt"

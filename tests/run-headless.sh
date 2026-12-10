#!/bin/sh
# Runs tests/index.html in headless Chrome and prints the results.
# Usage: sh tests/run-headless.sh [filter]     (needs Chrome and Ruby)
# If Chrome hasn't finished after 180 s it is stopped and the script says so (exit 2); the browser page
# http://localhost:8780/tests/ is always the reference run.
cd "$(dirname "$0")/.." || exit 1
PORT=8791
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
[ -x "$CHROME" ] || CHROME="/Applications/Google Chrome 2.app/Contents/MacOS/Google Chrome"
TMP="$(mktemp -d)"
ruby -run -e httpd . -p $PORT >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER $CHROME_PID 2>/dev/null; rm -rf "$TMP"' EXIT
sleep 1
"$CHROME" --headless=new --disable-gpu --no-first-run --user-data-dir="$TMP/profile" --window-size=1400,1000 \
  --virtual-time-budget=120000 --dump-dom "http://localhost:$PORT/tests/index.html${1:+?only=$1}" > "$TMP/dom.html" 2>/dev/null &
CHROME_PID=$!
i=0
while kill -0 $CHROME_PID 2>/dev/null; do
  i=$((i + 1))
  if [ $i -gt 180 ]; then
    kill $CHROME_PID 2>/dev/null; pkill -f "$TMP/profile" 2>/dev/null
    echo "headless Chrome did not finish within 180 s; open http://localhost:8780/tests/ instead"; exit 2
  fi
  sleep 1
done
python3 - "$TMP/dom.html" <<'PY'
import sys, re, html
dom = open(sys.argv[1], encoding="utf-8").read()
s = re.search(r'<div id="summary"[^>]*>(.*?)</div>', dom, re.S)
print(html.unescape(s.group(1)) if s else "no summary found")
for cls, body in re.findall(r'<li class="(\w+)">(.*?)</li>', dom, re.S):
    print(html.unescape(re.sub(r"<[^>]+>", "\n   ", body)).strip())
sys.exit(0 if s and " 0 failed" in s.group(1) else 1)
PY

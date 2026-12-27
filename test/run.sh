#!/usr/bin/env bash
# Test the built site in a real browser. Needs agent-browser: npm install -g agent-browser
# On a computer with a graphics chip, GPU=1 lets the browser use it, which is much faster.
# Set SITE to test a site that is already online.
cd "$(dirname "$0")/.." || exit 1
port=${PORT:-4184}
site=${SITE:-http://localhost:$port/}
out=$(mktemp -d)
if [ -z "$SITE" ]; then
  pnpm exec vite preview --port "$port" --strictPort > "$out/server" 2>&1 &
  server=$!
  for _ in {1..50}; do curl -s -o /dev/null "$site" && break; sleep 0.2; done
fi
trap '[ -n "$server" ] && kill "$server" 2>/dev/null; rm -rf "$out"' EXIT
curl -fs -o /dev/null "$site" || { echo "FAIL $site did not open"; grep -i error "$out/server" 2>/dev/null; exit 1; }

args="--autoplay-policy=no-user-gesture-required${GPU:+,--enable-gpu,--use-gl=angle,--use-angle=gl-egl,--ignore-gpu-blocklist}"
ab() { timeout 60 agent-browser "$@"; }
# page <name> <width> <height> <script> [what to run before loading the page again]
page() {
  export AGENT_BROWSER_SESSION="tide-$1-$$"
  ab --args "$args" open "$site" > /dev/null 2>&1
  ab set viewport "$2" "$3" > /dev/null
  ab eval "localStorage.clear(); $5" > /dev/null; ab reload > /dev/null
  # One call may last only 30 seconds, so start the script, then keep asking for its answer.
  ab eval "window.answer = ''; var job = (async () => { $(cat test/tools.js "test/$4")
return lines.join('\\n'); })(); job.then((r) => (window.answer = r), (e) => (window.answer = 'FAIL ' + e)); 0" > /dev/null
  local answer='""'
  for _ in {1..120}; do
    answer=$(ab eval 'window.answer')
    [ "$answer" != '""' ] && break
    sleep 1
  done
  { sed 's/\\n/\n/g; s/^"//; s/"$//' <<< "$answer"
    ab errors | sed 's/^/FAIL page error: /'; } > "$out/$1" 2>&1
  ab close > /dev/null 2>&1
}

# Without a graphics chip, too many pages at once would slow the sea down.
most=${MOST:-${GPU:+8}}
turn() { while [ "$(jobs -rp | wc -l)" -ge "$((${most:-4} + $([ -n "$server" ] && echo 1 || echo 0)))" ]; do sleep 1; done; }

# Three to test, some that are damaged, and enough high up on the sand that the sea brings no more.
beach='const find = (kind, x, more) => ({ kind, seed: 3, turn: 0, voice: 1, x, y: 0.28, ...more }); localStorage.setItem("tide-beach", JSON.stringify({ tide: 0.3, finds: [find(4, 0.2), find(9, 0.4), find(3, 0.5), find(0, 0.8), find(0, 0.6, { y: 7 }), find(1, 0.6, { voice: 99 }), null, 5, ...[0.1, 0.3, 0.45, 0.65, 0.9].map((x) => find(1, x, { y: 0.16 }))] }))'
life='localStorage.setItem("tide-beach", JSON.stringify({ tide: 0.3, finds: [[5, 0.5, 0.25], [6, 0.3, 0.6], [7, 0.8, 0.25], ...[0.1, 0.3, 0.6, 0.7, 0.9].map((x) => [4, x, 0.16])].map(([kind, x, y]) => ({ kind, seed: 3, turn: 0, voice: 0, x, y })) }))'
turn; page beach 1000 700 beach.js "$beach" & jobs=($!)
turn; page water 1000 700 water.js "$beach" & jobs+=($!)
turn; page life 1000 700 life.js "$life" & jobs+=($!)
turn; page sending 1000 700 sending.js "$life" & jobs+=($!)
turn; page first 1000 700 first.js & jobs+=($!)
turn; page phone 360 740 first.js & jobs+=($!)
turn; page flat 740 360 first.js & jobs+=($!)
wait "${jobs[@]}"
failed=0
for part in beach water life sending first phone flat; do
  echo "== $part"
  cat "$out/$part"
  grep -q '^PASS' "$out/$part" && ! grep -q '^FAIL' "$out/$part" || failed=1
done
exit $failed

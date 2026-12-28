#!/usr/bin/env bash
# Like the marking: for each file of docs/api/, stop the server, seed, start it, run the course's
# contract checker on that one file. Run from server/ with .env filled in (and the database up).
#   bash scripts/check-contract.sh            all files
#   bash scripts/check-contract.sh 05         files whose name starts with 05
set -u
cd "$(dirname "$0")/.."
PORT_USED="${PORT:-3001}"
fail=0
for f in ../docs/api/${1:-}*.md; do
  name=$(basename "$f"); [ "$name" = README.md ] && continue
  [ -n "${SERVER_PID:-}" ] && kill "$SERVER_PID" 2>/dev/null && wait "$SERVER_PID" 2>/dev/null
  npm run seed >/dev/null 2>&1 || { echo "seed failed"; exit 1; }
  npm start >/tmp/contract-server.log 2>&1 & SERVER_PID=$!
  for _ in $(seq 1 50); do curl -s "http://localhost:$PORT_USED/api/catalogue" >/dev/null 2>&1 && break; sleep 0.2; done
  printf '%s: ' "$name"
  out=$(node ../tools/contract-check.mjs --base "http://localhost:$PORT_USED" --repo .. --only "$name" 2>&1); rc=$?
  echo "$out" | tail -1
  [ "$rc" -eq 0 ] || fail=1
done
[ -n "${SERVER_PID:-}" ] && kill "$SERVER_PID" 2>/dev/null
exit $fail
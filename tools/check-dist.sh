#!/usr/bin/env bash
# Is client/dist what the current source builds? Builds the source into a temporary folder and compares
# it with client/dist, file by file. Run it as the last step before zipping (after `npm run build`).
#   bash tools/check-dist.sh
# Exits 0 when dist is current, 1 when it is not (and says what differs).
set -eu
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root/client"
[ -d dist ] || { echo "client/dist does not exist: run 'npm run build' in client/"; exit 1; }
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
npx vite build --outDir "$tmp/dist" --emptyOutDir >/dev/null
if diff -rq dist "$tmp/dist" >"$tmp/diff.txt"; then
  echo "client/dist is current: it is what client/src builds today."
else
  echo "client/dist is OLD or hand-edited. Run 'npm run build' in client/, then check again. Differences:"
  cat "$tmp/diff.txt"
  exit 1
fi
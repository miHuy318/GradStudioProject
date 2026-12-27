#!/usr/bin/env bash
# Installs the packages of server/ and client/ exactly as the lock files say, without install scripts
# (the same way the marker does it).
#   bash tools/install.sh            install both
#   bash tools/install.sh --build    install both, then rebuild client/dist
set -eu
root="$(cd "$(dirname "$0")/.." && pwd)"
for dir in server client; do
  echo "== $dir: npm ci --ignore-scripts"
  (cd "$root/$dir" && npm ci --ignore-scripts)
done
if [ "${1:-}" = "--build" ]; then
  echo "== client: npm run build"
  (cd "$root/client" && npm run build)
  echo "client/dist was rebuilt: commit it, then run: bash tools/check-dist.sh"
fi
echo "done"
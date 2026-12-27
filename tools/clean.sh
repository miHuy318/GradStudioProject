#!/usr/bin/env bash
# Removes what npm installed: server/node_modules and client/node_modules.
# It does not touch client/dist (it is committed), server/uploads, .env files or the database.
#   bash tools/clean.sh              remove both node_modules folders
#   bash tools/clean.sh --uploads    also remove the files in server/uploads
set -eu
root="$(cd "$(dirname "$0")/.." && pwd)"
for dir in server client; do
  if [ -d "$root/$dir/node_modules" ]; then
    echo "removing $dir/node_modules"
    rm -rf "$root/$dir/node_modules"
  else
    echo "$dir/node_modules is not there"
  fi
done
if [ "${1:-}" = "--uploads" ] && [ -d "$root/server/uploads" ]; then
  echo "removing server/uploads"
  rm -rf "$root/server/uploads"
fi
echo "done"
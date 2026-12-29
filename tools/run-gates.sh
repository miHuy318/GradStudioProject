#!/usr/bin/env bash
# Runs every gate of HARNESS.md section 2, one after the other, from the repository root, and prints each
# command, what it printed and its exit code. It does not stop at the first failure.
#   bash tools/run-gates.sh > checks/gates-final.txt
# Needs (see HARNESS.md section 3): `bash tools/install.sh` done, server/.env copied from server/.env.example,
# DATABASE_URL pointing at an EMPTY test database, JWT_SECRET set. The exit code is the number of failed gates.
set -u
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"
: "${DATABASE_URL:?set DATABASE_URL to an empty test database}"
: "${JWT_SECRET:?set JWT_SECRET to any long random value}"
failed=0
run() {
  printf '\n$ %s\n' "$1"
  bash -c "$1" 2>&1
  rc=$?
  printf '[exit %s]\n' "$rc"
  [ "$rc" -eq 0 ] || failed=$((failed + 1))
}
printf 'commit: %s\n' "$(git rev-parse --short HEAD)"
printf 'tags on it: %s\n' "$(git tag --points-at HEAD | tr '\n' ' ')"
printf 'node: %s\n' "$(node --version)"
run "cd server && npm run format:check"
run "cd server && npm run lint"
run "cd server && npm test"
run "bash server/scripts/check-contract.sh"
run "cd client && npm run format:check"
run "cd client && npm run lint"
run "cd client && npm run build"
run "bash tools/check-dist.sh"
run "bash server/scripts/scan-history.sh"
printf '\ngates failed: %s\n' "$failed"
exit "$failed"
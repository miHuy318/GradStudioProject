#!/usr/bin/env bash
# The checks to run before zipping, in the order of the marking. Run from anywhere:
#   DATABASE_URL=postgres://... JWT_SECRET=$(openssl rand -hex 32) bash tools/pre-zip.sh
#   bash tools/pre-zip.sh <StudentID>[-<StudentID>...] <total>     also makes the zip, one folder up
# Use an EMPTY database (npm test expects one). It stops at the first problem.
# The gateway variables (VNP_*) may stay placeholders: the tests sign with their own secret.
set -eu
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"
step() { printf '\n== %s\n' "$1"; }
die()  { printf 'STOP: %s\n' "$1"; exit 1; }

: "${DATABASE_URL:?set DATABASE_URL to an empty database}"
: "${JWT_SECRET:?set JWT_SECRET to any long random value}"

step "1. files that must not be in the repository"
[ -d .git ] || die "no .git folder: zip the repository folder itself, not a download"
tracked="$(git ls-files | grep -E '(^|/)(\.env|marking\.env)$' || true)"
[ -z "$tracked" ] || die "committed secret file(s): $tracked"
git ls-files | grep -E '(^|/)node_modules/' >/dev/null && die "node_modules is committed"
git ls-files | grep -E '^server/uploads/' >/dev/null && die "uploaded files are committed"
[ -n "$(git ls-files client/dist/index.html)" ] || die "client/dist is not committed"
echo "ok"

step "2. dossier: the files PA#5 asks for, and every commit id HARNESS.md names"
for f in CLAUDE.md HARNESS.md AI-LOG.md SELF_ASSESSMENT_REPORT.md checks/gates-final.txt checks/ci-runs.png .github/workflows/ci.yml; do
  [ -s "$f" ] || die "missing or empty: $f"
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 || die "not committed: $f"
done
if grep -n -E 'DEMO-COMMIT|SHORT-COMMIT|ALLOW-COMMIT|TODO' HARNESS.md; then die "HARNESS.md still has a placeholder (lines above)"; fi
ids="$(grep -oE '`[0-9a-f]{7}`' HARNESS.md | tr -d '`' | sort -u)"
for id in $ids; do
  git cat-file -e "$id^{commit}" 2>/dev/null || die "HARNESS.md names $id, which is not a commit of this repository"
done
echo "ok: $(echo "$ids" | wc -l | tr -d ' ') commit ids named in HARNESS.md, all exist"

step "3. server: npm ci --ignore-scripts, format, lint, npm test (empty database)"
cd server
npm ci --ignore-scripts >/dev/null
npm run format:check
npm run lint
npm test 2>&1 | tail -12
cd ..

step "4. server: seed twice, then every contract file on its own fresh seed"
cd server
npm run seed >/dev/null && npm run seed >/dev/null && echo "seed ran twice"
out="$(bash scripts/check-contract.sh 2>&1)"; echo "$out"
bad="$(echo "$out" | grep -v -E '^[0-9]{2}-.*: ([0-9]+)/\1 examples answered as written; 0 FAIL' || true)"
[ -z "$bad" ] || { echo "$bad"; die "a contract file failed (lines above)"; }
[ "$(echo "$out" | wc -l)" -ge 10 ] || die "fewer than 10 contract files were checked"
cd ..

step "5. history: no secret in any commit on any branch"
bash server/scripts/scan-history.sh

step "6. client: format, lint, build last, then check dist"
( cd client && npm ci --ignore-scripts >/dev/null && npm run format:check && npm run lint && npm run build >/dev/null )
bash tools/check-dist.sh
[ -z "$(git status --porcelain client/dist)" ] || die "client/dist differs from the last commit: commit it"

step "7. everything committed, and the tag final is on the last commit"
[ -z "$(git status --porcelain)" ] || { git status --short; die "uncommitted changes"; }
git rev-parse -q --verify refs/tags/final >/dev/null || die "no tag final (git tag final)"
[ "$(git rev-parse 'final^{commit}')" = "$(git rev-parse HEAD)" ] || die "tag final is not on the last commit"
echo "ok"

if [ $# -ge 2 ]; then
  name="$1_$2.zip"
  step "8. zip: ../$name (the folder itself, with .git and client/dist; without node_modules, server/.env, uploads)"
  cd "$root/.."
  rm -f "$name"
  zip -rq "$name" "$(basename "$root")" -x '*/node_modules/*' '*/server/.env' '*/server/marking.env' '*/server/uploads/*'
  ls -l "$name"
  unzip -l "$name" | grep -E '\.git/HEAD|client/dist/index.html' | sed 's/^ *//'
else
  echo
  echo "All checks passed. To zip: bash tools/pre-zip.sh <StudentID> <total>"
fi
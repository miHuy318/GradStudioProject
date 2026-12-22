#!/usr/bin/env bash
# S2: searches every commit on every branch for what must never be committed:
#   1. a .env or marking.env file (even one that was deleted later)
#   2. a line that gives JWT_SECRET, VNP_HASH_SECRET or SMTP_PASS a real-looking value
#   3. a connection string with a password that is not a placeholder
#   4. a JWT (eyJ...eyJ...)
# Run from inside the repository:   bash server/scripts/scan-history.sh
# Prints what it found and exits 1; prints "history is clean" and exits 0 otherwise.
set -u
found=0

files=$(git log --all --name-only --pretty=format:'%h' | awk '/^[0-9a-f]{7,}$/ { c = $0; next } /(^|\/)(\.env|marking\.env)$/ { print c ": " $0 }')
if [ -n "$files" ]; then
  echo "A secrets file is in the history:"; echo "$files"; found=1
fi

hits=$(git log --all -p --no-color --pretty=format:'commit %h' | awk '
  /^commit [0-9a-f]+$/ { commit = $2; next }
  /^\+\+\+ / { file = $2; next }
  /^\+/ {
    line = substr($0, 2)
    placeholder = "(replace|change-me|changeme|your-|example|placeholder|<)"
    if (match(line, /(JWT_SECRET|VNP_HASH_SECRET|SMTP_PASS)["\x27]?[ \t]*[=:][ \t]*["\x27]?[A-Za-z0-9+\/_.-]{16,}/)) {
      value = substr(line, RSTART, RLENGTH); sub(/^[^=:]*[=:][ \t]*["\x27]?/, "", value)
      # code that makes or reads a key (crypto.randomBytes(...), loadKey()) is not a key
      if (value !~ placeholder && line !~ /(JWT_SECRET|VNP_HASH_SECRET|SMTP_PASS)["\x27]?[ \t]*[=:][ \t]*["\x27]?[A-Za-z_][A-Za-z0-9_.]*[(]/) print commit " " file ": secret value: " substr(line, 1, 60)
    }
    if (match(line, /postgres(ql)?:\/\/[^:\/ @]+:[^@ \/]{4,}@/)) {
      cs = substr(line, RSTART, RLENGTH); pw = cs; sub(/^[^:]*:\/\/[^:]*:/, "", pw); sub(/@$/, "", pw)
      if (pw !~ placeholder) print commit " " file ": connection string with a password: " cs
    }
    if (line ~ /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}/) print commit " " file ": a JWT"
  }')
if [ -n "$hits" ]; then
  echo "A secret value is in the history:"; echo "$hits"; found=1
fi

if [ "$found" -eq 0 ]; then echo "history is clean"; fi
exit "$found"
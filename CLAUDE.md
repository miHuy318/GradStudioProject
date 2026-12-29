# CLAUDE.md: GradStudio (CSC13008)

Rules for every assistant and every team member. Read it before changing anything. It takes two minutes.

## Stack

- `server/`: Node 22, Express 5 (ES modules), PostgreSQL 16 through plain `pg` (no ORM), `bcryptjs`, `jsonwebtoken`, `multer`, `nodemailer`, `node:test`.
- `client/`: React, Vite, React Router, plain CSS. Build output `client/dist/` is committed.
- `docs/api/` is the API contract the server must serve. `tools/contract-check.mjs` is the course checker.
- Every setting comes from `.env` (see `server/.env.example`, placeholders only). Only `server/src/config.js` reads it.
- No package with an install script (the marker runs `npm ci --ignore-scripts`). No new dependency without asking.

## Commands

Run them from the repository root. Each one must pass before a commit.

| What | Command |
|---|---|
| Install | `bash tools/install.sh` |
| Server format | `cd server && npm run format:check` (fix: `npm run format`) |
| Server lint | `cd server && npm run lint` |
| Server tests (empty or test database only) | `cd server && npm test` |
| Contract examples | `bash server/scripts/check-contract.sh` |
| Client format | `cd client && npm run format:check` |
| Client lint | `cd client && npm run lint` |
| Client build is committed | `cd client && npm run build`, then `bash tools/check-dist.sh` |
| History has no secret | `bash server/scripts/scan-history.sh` |

`npm test` and `npm run seed` wipe tables. Never point them at the development database.

## Conventions

- Order of work: change `docs/api/` (with a line in its `## Changes`), then the test (red), then the code. One commit each.
- One slice per request. Commit before each request, so every change of the assistant is its own diff.
- After every request read `git diff -- server/test docs/api server/src/db/data`. A change there that was not asked for is rejected.
- Formatting is Prettier (`.prettierrc.json`); do not hand-format.
- The role comes from the verified token only. Money, status and customer are worked out by the server.
- One error shape for every refusal; a message per wrong field; no stack, SQL or file path in an answer.
- Front end: follow `docs/api/`, relative `/api/...` paths, loading, error with Retry and empty on every screen that loads data, `AuthImage` for photos that need the token, usable at 360, 768 and 1280 px. More in `FRONTEND.md`.
- Every slice gets an `AI-LOG.md` entry: what the assistant got wrong and the check that caught it.
- When you create a file, say where it goes. Send only the files that changed.
- Import paths match the file name letter for letter (./pages/AdminInBox.jsx). macOS does not care, the Linux build and CI do.
- A check script must be able to fail. After writing one, break its input once on purpose, see it go red, and write that in the commit message.
- Test source holds no text that looks like a secret or a password in a connection string. Build such strings at run time.

## Never

- Commit `.env`, `marking.env`, a connection string with a password, a JWT key, a gateway secret or a token.
- Write a fallback for a secret (`process.env.JWT_SECRET || '...'`). Without `JWT_SECRET` the server stops with a message.
- Use `cors()` without options, `Access-Control-Allow-Origin: *`, or echo the request's origin.
- Build a query from strings (`${}` or `+` in `.query(`). Parameters only.
- Store a password as text, or take a role from a body.
- Trust an upload's name or `Content-Type`, or an unsigned payment result.
- Edit a test, `docs/api/`, `tools/contract-check.mjs` or the seed to make something pass. Stop and say which one you think is wrong.
- Use `.skip`, `.only` or `todo` in a test.
- Call the payment gateway outside its sandbox (`VNP_URL` is the VNPay sandbox address only), or send a reminder to a real e-mail address from a test or a demo.
- Change the database structure anywhere but `server/src/db/schema.sql`.
- Weaken, skip or switch off a gate, or add `eslint-disable`, without the reason written in the commit message and in `HARNESS.md`.
- Rewrite git history (rebase, amend, filter-branch).
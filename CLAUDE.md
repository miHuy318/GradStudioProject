# CLAUDE.md: GradStudio PA#4 (CSC13008)

Rules file for every assistant and every team member. Read it before changing anything.

The PA#2 static pages and the PA#3 React app are finished. PA#4 adds the real server (`server/`) behind the same contract. The PA#2 and PA#3 rules for the front end are kept at the end of this file.

## Project

| Location | What it is |
|---|---|
| `docs/api/` | The API contract: `README.md` plus one file per resource. This is the thing the server must serve. |
| `server/` | The Express server (Node 22, ESM). Source in `server/src/`, tests in `server/test/`, scripts in `server/scripts/`. |
| `server/src/db/schema.sql`, `server/src/db/seed.js`, `server/src/db/data/` | The schema and the starting data. |
| `client/` | The React app (Vite). Build in `client/dist/`, committed. |
| `tools/contract-check.mjs` | The course's contract checker. Do not edit it. |
| `tools/check-dist.sh`, `tools/pre-zip.sh` | Our checks: `client/dist` matches the source; the list to run before the zip. |
| `BACKEND.md`, `FRONTEND.md` | Team, how to run, demo accounts, rules and checks, decisions, not done. |
| `brief.md`, `AI-LOG.md`, `SELF_ASSESSMENT_REPORT.md` | What we gave the assistant, what it got wrong, our own marks. |

## Server stack (decided, do not change without asking)

- Node 22, Express 5, ES modules. PostgreSQL through plain `pg` (no ORM), reached only through `DATABASE_URL`. Developed on PostgreSQL 16.
- Passwords: `bcryptjs`. Tokens: `jsonwebtoken`, HS256, 8 hours, key from `JWT_SECRET`. Uploads: `multer` (memory storage) plus our own check of the first bytes. Mail: `nodemailer`. Tests: `node:test` with real HTTP requests.
- **No package with an install script** (the marker runs `npm ci --ignore-scripts`): no native `bcrypt`, `sharp`, `better-sqlite3`, no ORM that downloads an engine.
- One module reads the environment: `server/src/config.js`. Every variable is in `server/.env.example` with a placeholder, never a real value.
- Modules: routes in `server/src/routes/`; middleware and helpers at the top of `server/src/` (`auth.js`, `errors.js`, `cors.js`, `validate.js`, `schedule.js`, `time.js`); data access in the route files and `server/src/db/` (`pool.js`, `tx.js`); payments in `server/src/payments/`; reminders in `server/src/reminders/`.
- The payment gateway (VNPay sandbox) is set up only through `.env`. Nothing about it is written in code.

## Order of work (never reversed)

1. The contract in `docs/api/` is changed first, with a line in that file's `## Changes`, and committed.
2. The test for the rule or endpoint is written and run. It must fail for the right reason (not because the route does not exist, when a 403 or a 404 is allowed). Then it is committed.
3. Only then the code that makes it pass, committed on its own.

## Rules for the assistant

- **Follow `docs/api/`.** Same paths, status codes and field names. The error shape is the contract's one shape for every refusal (400, 401, 403, 404, 409, 503), with a message for the field that is wrong.
- **Never change a test, the contract or the seed to make something pass.** If the code and a test disagree, stop and say which one you think is wrong and why. The team decides. A test that was really wrong is fixed in its own commit with its own `AI-LOG.md` entry, and it stays as strict as before.
- **Read `git diff -- server/test docs/api server/src/db/data` after every request.** A change there that was not asked for is rejected.
- Rules R1-R9 and flaws S1-S5 are in `BACKEND.md` section 5, each with the file that enforces it and the test that proves it. A new rule gets its row there.
- **The role comes from the verified token only,** never from a body, a query or a header. A record is looked up, then checked against the caller (404, then 403). Lists are filtered by the caller.
- **Never trust an unsigned payment result.** Amounts, statuses, prices and customers are worked out by the server; a body field for one of them is refused (400).
- Every request body is validated: missing field, wrong type, out of limits gives 400 with a message for that field; an unknown field is refused, never stored; broken JSON gives 400, not 500; a missing id gives 404.
- An error answer never carries a stack, SQL, a file path or a connection string. The reason goes to the server log only.
- **No new dependency without asking the team.** Every library is in `BACKEND.md` or `FRONTEND.md`.
- When you create a file, say where it goes in the repository. Send only the files that changed.

## Never

- Commit `.env`, `marking.env`, a connection string with a password, a JWT key, a gateway secret or a token. `.env.example` has placeholders only.
- `process.env.JWT_SECRET || 'something'`, or any fallback for a secret. Without `JWT_SECRET` the server stops with a message.
- `cors()` with no options, `Access-Control-Allow-Origin: *`, or the request's origin echoed back. The only origin ever allowed is `CORS_ORIGIN`, and with it unset nobody is.
- A query built from strings (`${}` or `+` in an argument of `.query(`). Parameters (`$1`, `$2`) only.
- A password stored as text, or a role taken from the body.
- Editing a test so that it passes; `.skip`, `.only` or `todo` in a test.
- Changing `docs/api/`, `tools/contract-check.mjs` or the seed to make the code pass.
- Storing an upload under the name the user gave, or trusting its `Content-Type`.
- A stack, SQL or file path in an answer.
- A package with an install script.

## Definition of done (run before every commit)

1. In `server/`: `npm ci --ignore-scripts`, then `npm test` on an empty database: no failure, no `.skip`/`.only`/`todo`.
2. `npm run seed` then `npm start`; `bash server/scripts/check-contract.sh`: every file of `docs/api/` passes on its own, on a fresh seed.
3. The checks of `BACKEND.md` section 5 for the rule or flaw just changed.
4. `git diff -- server/test docs/api server/src/db/data` shows only what was asked for.
5. `bash server/scripts/scan-history.sh` prints `history is clean`; `git status` shows no `.env`.
6. For a change in `client/`: `npm run build`, then `bash tools/check-dist.sh` says `client/dist` is current.

## Workflow

- One slice per request. Commit before every request to the assistant, so each of its changes is its own diff.
- Commit order: contract, then tests (red), then code. One commit per rule or resource; each message says what changed.
- Add an `AI-LOG.md` entry under `## PA#4` for every slice, with what the assistant got wrong and the check that caught it.

## Front end rules (PA#2 and PA#3, still apply to `client/`)

- Follow `docs/api/`; relative paths only (`/api/...`, never `http://localhost:3001/...`); no data written into components; React, Vite, React Router, plain CSS with the PA#2 tokens; no form library, no data library, no CSS framework.
- Every screen that loads data has loading, an error with a Retry button (one per screen) and an empty message. One auth context holds the user and the token (`gradstudio.token` in `localStorage`); every request sends `Authorization: Bearer`; a 401 clears the token and the login page says the session ended.
- Photos that need the token are fetched with it and shown from a blob (`AuthImage`); a plain `<img src>` cannot send it.
- Forms: visible label, one message per field tied to the field, API 400 messages on the matching fields, typed values kept, no double submit, file type and size checked before sending.
- Usable at 360, 768 and 1280 px with no sideways scroll; landmarks; one `<h1>`; buttons for actions, links for moving; 44 px tap targets; contrast 4.5:1; spacing from the `--space-*` scale; no `!important`, no fixed widths, no `overflow-x: hidden`.
- Every change of role is signing out and in; no demo controls. A clash or a status is said in words.
- No photos of real people. Nothing needs the network except `/api`: no CDN, no web font.
- Content: customer Linh, admin Thảo, make-up artist Mai, photographer Tuấn, Phòng B; booking `GS-1024` (Gói Tốt nghiệp Premium, 1.800.000đ, deposit 540.000đ, remainder 1.260.000đ) on 24/10/2026; exact status names; the buttons `Tạo booking`, `Thanh toán cọc 30%`, `Nhận ảnh`; the slot is held only after the deposit succeeds.
- `client/dist/` is rebuilt as the very last step before the zip and checked with `bash tools/check-dist.sh`.
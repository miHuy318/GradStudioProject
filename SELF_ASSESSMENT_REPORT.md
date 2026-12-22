# Self-assessment: PA#4 Express back end

Submitted by: 24120321 - Bùi Ngọc Minh Huy 
Total I claim: 82 / 100

Numbers below come from a run on a clean copy of the repository (`npm ci --ignore-scripts`, a new empty PostgreSQL 16 database, `.env` made from `.env.example`): `npm test` 156 of 156 in 42 seconds; `npm run seed` twice without error; every file of `docs/api/` on its own fresh seed through `server/scripts/check-contract.sh`, 107 of 107 examples answered as written.

| Criterion | Max | I claim | Evidence |
|---|---|---|---|
| 1. The contract, served | 15 | 13 | all ten files `docs/api/01` to `10` pass alone on a fresh seed (107 of 107 examples, status and field names); required, type and limit checks in each resource's test file (`server/test/*.test.js`); broken JSON gives 400 (`auth: broken JSON…`) and an unknown path 404 in the one error shape (`server/test/errors.test.js`). Gap: we cannot see the marker's own requests, and the payment example that only the gateway can produce is shown by its refusals (`docs/api/06-payments.md`) |
| 2. The rules R1-R9 | 15 | 13 | `BACKEND.md` section 5 gives the file, the test and the requests for each rule; tests `R1` to `R9` in `server/test/` (11, 4, 4, 3, 7, 4, 9, 5 and 12 tests); every refusal answers in the contract's error shape. Gap: R4 and R8 were checked with results signed by our own copy of the VNPay algorithm, not by the real sandbox |
| 3. The whole flow on the real API | 10 | 7 | a 19-step walk of the built `client/dist` on the real server, 19 of 19: sign-in, payment return (success, failure, forged), gallery, `Nhận ảnh`, staff upload and private preview, expired session message, every role's screens at 360 px with no sideways scroll (`FRONTEND.md` section 7). Gap: the chat, proposal and booking forms were prepared through the API in that walk, not clicked; the real gateway page was never opened; we did not run the marker's restart with another `JWT_SECRET` |
| 4. Structure, database and seed | 5 | 5 | modules in `server/src/` (`routes/`, `db/`, `payments/`, `reminders/`, one `config.js` that reads the environment); `server/src/db/schema.sql`; `npm run seed` run twice in a row on the same database with the same result; the database is found through `DATABASE_URL` only (`BACKEND.md` sections 2 and 4) |
| 5. Sign-in, JWT and roles | 10 | 9 | `server/test/auth.test.js` (on `GET /api/auth/me`: no token, a token signed with another secret, `alg: none`, expired and an edited payload all 401; same answer for a wrong password and an unknown e-mail; `exp` within 24 hours; a `role` in a body refused; passwords stored hashed); role from the verified token in `server/src/auth.js`; the 8-caller matrix of `S4` in `server/test/security.test.js` for 401 and 403 on all 31 endpoints (the five bad-token kinds are tried on `/me`, which shares its check with every route); token place and reason in `BACKEND.md` section 7 |
| 6. The five security flaws S1-S5 | 15 | 13 | S1 `server/test/security.test.js` (injection strings, source scan with no string-built `.query(`); S2 `server/test/s2-secrets.test.js` and `server/scripts/scan-history.sh`; S3 `server/test/s3-cors.test.js` and `server/src/cors.js`; S4 the matrix of 31 endpoints times 8 callers with a fingerprint of every table before and after, shown not to be empty by breaking two ownership checks on purpose (Slice 8 in `AI-LOG.md`); S5 `server/test/uploads.test.js` (type from the first bytes, size, stored name, private file route). Gap: the history scan only finds text, and it was run by us on our own repository |
| 7. Tests | 10 | 8 | 156 tests, `node:test`, real HTTP requests, no `.skip`, `.only` or `todo` (`pre-zip.sh` greps for them); one or more tests for each of R1-R9 and S1-S5 with the id first in the name; offline (the reminder test receives its e-mail on a small SMTP sink inside the test). Two tests were changed after they were first committed, both written out in `AI-LOG.md` (the R3 sum in Slice 3, the `serviceId[]` case in Slice 8); each stayed an exact assertion. Gap: some tests and their code were delivered together in one response and we committed them apart afterwards; check `git log` for which order each pair has |
| 8. The brief and the rules file | 5 | 3 | `brief.md` holds the prompts as sent, in order, and what the attached rubric handed over; `CLAUDE.md` now has the server stack, the never list, the order of work and the definition of done. Gap: `brief.md` has no single standing brief that states the order and the "never change a test" rule as a constraint on every request, and the server version of `CLAUDE.md` was written in the last slice |
| 9. AI-LOG.md | 10 | 8 | `## PA#4` with one entry per slice, each with `Changed` and `Rejected` and the check that found each problem: the 1645000 amount in R6 (Slice 4), the R3 sum (Slice 3), the UTC `Z` in `createdAt` (Slice 1), per-file contract failures (Slices 3 and 7), the empty mutation run (Slice 8), the build errors (Slice 9). Gap: the first slices are written from what we remember of them; several entries say that the checks found nothing |
| 10. Commit history | 5 | 3 | contract, tests and code in separate commits for most slices (`git log --oneline`); one commit per resource or rule where we managed it. Gap: some commits hold a whole slice of files, and the paperwork (`CLAUDE.md`, `BACKEND.md`, `brief.md`) came last |

## What we did not manage

- Open a real payment sandbox which is not needed considering the scale of this project.
- Mailpit was not run; reminder e-mails were received by a small SMTP sink inside the test. 
- PostgreSQL 17 cannot be fuffiled due to assistance's version differ. So we used 16.
- The chat form, the proposal form and booking creation of the front end were not clicked through by us on the built `client/dist`; the walk prepared them through the API.
- No refund is modelled for a booking cancelled after its deposit.
- The reminder list has a screen for the customer only; the contract has no admin list.
- The history scan reads text only.

## What I would do differently

- Open a real payment sandbox. 
- CLAUDE.md and brief.md actually update every slices, which I keep forgoting about.

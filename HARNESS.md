# HARNESS.md

The harness around the assistant for GradStudio: the rules file, the gates, and what each caught.
Every commit named here exists in this repository. Where this file and `git log` disagree, `git log` is right.

## 1. Team

Student: Bùi Ngọc Minh Huy - 24120321. One-person team, so all parts of GradStudio are mine: the contract (`docs/api/`), the React client, the Express server and its tests, and this harness.
The assistant is Claude (chat). It drafts; the student reads every diff, runs every gate, writes the commit messages and the `AI-LOG.md` entries, and does every commit and push. The assistant never pushes and never touches the development database.

## 2. Gates

Rules file: `CLAUDE.md` (stack, commands, conventions, never list). Each gate is one command. CI is `.github/workflows/ci.yml` (added in `ef2d1f8`), four jobs on `ubuntu-latest`, Node 22 (the rubric names no version; the server also targets Node 22), PostgreSQL 16 service for the two jobs that need a database.

| Gate | What it checks | Tool | Command (repository root) | Where it runs | Added in | One run where it went red |
|---|---|---|---|---|---|---|
| Server format | Source and tests follow one style | Prettier 3 | `cd server && npm run format:check` | CI job `server`; locally | `ebb63de` | First CI run, commit `ef2d1f8`: format check failed. Fixed by `6e99494`. |
| Server lint | Unused code, `==`, `var`, a `.query(` built from a template or `+` | ESLint 9 | `cd server && npm run lint` | CI job `server`; locally | `ebb63de` (the `.query(` rule too) | First CI run, `ef2d1f8`: lint failed. Fixed by `bc2a3b9`. |
| Server tests | 158 HTTP tests of the rules R1-R9 and flaws S1-S5, on an empty database | `node:test` | `cd server && npm test` | CI job `server`; locally on a test database | `1d1ec09` | Slice 2A, `f9531f4`: the new tests were written first and failed as planned (38 failed) before the code existed. Local run, not CI. |
| Contract examples | Every example of every `docs/api/` file against the running server, on a fresh seed | course checker `tools/contract-check.mjs` | `bash server/scripts/check-contract.sh` | CI job `contract`; locally | `010fbd7` (it could not fail until `3fb885e`) | Demonstration on branch `demo/red-gates`, commit `0016720` (one example changed on purpose; never merged). No real red run: the contract was always met after `3fb885e`. |
| Client format | Same as server | Prettier 3 | `cd client && npm run format:check` | CI job `client`; locally | `ebb63de` | First CI run, `ef2d1f8`: format check failed. Fixed by `6e99494`. |
| Client lint | Hooks rules, keys, `==`, `var`, `target=_blank`, `dangerouslySetInnerHTML` | ESLint 9 with react and react-hooks | `cd client && npm run lint` | CI job `client`; locally | `ebb63de` | No red run on the real code. Demonstration on branch `demo/red-gates`, commit `0016720`. |
| Client build | The app builds on Linux (case-sensitive file names) | Vite | `cd client && npm run build` | CI job `client`; locally | existing since PA#3; made a gate in `ef2d1f8` | First CI run, `ef2d1f8`: `AdminInbox.jsx` could not be resolved. Fixed by `c699c45`. |
| `client/dist` is current | The committed build is what the source builds | `tools/check-dist.sh` | `bash tools/check-dist.sh` (after the build) | CI job `client`; locally | `2cdc3ae` | Demonstration on branch `demo/red-gates`, commit `0016720`. |
| History has no secret | No `.env`, secret value, connection string with a password or token in any commit of any branch | `server/scripts/scan-history.sh` | `bash server/scripts/scan-history.sh` | CI job `history`; locally | `010fbd7`; rewritten with the allow list in `c7f73f6` | Local run on 28 Dec: hits in `2815fe7` and `9f2bc7a`, allowed by `abac5bc`. Then the strings I had written into the S2 test in `c7f73f6` were flagged, fixed by `9153d53`. |

Local convenience, not gates: `bash tools/install.sh` (clean install of both folders), `bash tools/clean.sh`, `bash tools/pre-zip.sh` (runs the gates in the order of the marking before the zip), `bash tools/run-gates.sh` (runs the nine gates above one after the other and prints every command, its output and its exit code; it does not stop at the first failure).

### Weakened gates

The history scan has an allow list, `server/scripts/scan-history.allow`. A line hides the hits of one commit in one file and nothing else. There are five lines, each a known false alarm in a commit that cannot be changed without rewriting history. Each carries its reason on the same line in the file:

| Line | Reason |
|---|---|
| `2815fe7 server/test/security.test.js` | The S2 test wrote a made-up value into a temporary repository. No real key. |
| `9f2bc7a README.md` | The README's example connection string, whose user and password were the words USER and PASSWORD, placeholders to replace. The line is removed now, the old commit stays. |
| `c7f73f6 server/test/security.test.js` | The updated S2 test had literal test strings. Rewritten to build them at run time in `9153d53`. |
| `b8d3484 server/scripts/scan-history.allow` | The allow file itself quotes the README example, so the commit that edited it was flagged. |
| `17288a2 HARNESS.md` | The first version of this file quoted two example connection strings (the README one and the one from the S2 test) in the table above and in incident 2. The gate flagged it. Added in `ba24e85`. The strings are no longer in this file. |

The reasons were missing for a while; they were put back in `b8d3484`. No other gate was weakened, skipped or switched off. There is no `.skip`, `.only` or `todo` in the repository.

Two inline switches-off of the client rule `react-hooks/exhaustive-deps` exist, both older than the lint gate (`c4877dd` in `MessageLog.jsx`, `2cdc3ae` in `PayResult.jsx`). They had no written reason when the gate was added; the reasons are now written next to them (`bf0b2ad` below) and here:
- `client/src/components/chat/MessageLog.jsx`: the scroll effect must run when the message count changes, not when `last` (a new object on every render) or `selfId` change.
- `client/src/pages/PayResult.jsx`: the effect runs once when the page opens, guarded by the `sent` ref; `search` and `report` do not change while the page is shown.

Only comments changed in that commit; the built `client/dist` is identical.

Two rules of the linter are adjusted, each with its reason in a comment in the config: `no-unused-vars` has `ignoreRestSiblings: true`, and the `.query(` rule applies only to `src/` because tests need dynamic table names.

## 3. Run it from a fresh copy

Needs Node 22, PostgreSQL 16 and git. Use an empty test database, never the development one: `npm test` and the seed drop and recreate tables.

```sh
git clone https://github.com/miHuy318/GradStudioProject.git gradstudio && cd gradstudio
git checkout final
bash tools/install.sh
createdb gradstudio_check          # or any empty PostgreSQL 16 database; with Docker:
                                   # docker run --rm -d -e POSTGRES_USER=gradstudio -e POSTGRES_PASSWORD=change-me -e POSTGRES_DB=gradstudio_check -p 5544:5432 postgres:16
cp server/.env.example server/.env
export DATABASE_URL=postgres://<user>:<password>@localhost:5432/gradstudio_check
export JWT_SECRET="$(openssl rand -hex 32)"
bash tools/run-gates.sh            # the nine gates below, one after the other, with their output
```

The nine commands that script runs, one per gate, from the repository root:

```sh
(cd server && npm run format:check)
(cd server && npm run lint)
(cd server && npm test)
bash server/scripts/check-contract.sh
(cd client && npm run format:check)
(cd client && npm run lint)
(cd client && npm run build)
bash tools/check-dist.sh
bash server/scripts/scan-history.sh
```

The Actions page of the repository: https://github.com/miHuy318/GradStudioProject/actions

`DATABASE_URL` and `JWT_SECRET` in the shell win over the placeholders in `.env`. The expected output is in `checks/gates-final.txt`, made with `bash tools/run-gates.sh > checks/gates-final.txt` from a fresh clone (it differs from a new run only in times and in the commit line).
Note: `client/dist` is committed, so `npm run build` there rewrites it; `check-dist.sh` then says it is current only if the committed build matches.

## 4. Rules file timeline

One row per change to `CLAUDE.md` since it was created.

| Date | Commit | Line added, changed or removed | What made me change it |
|---|---|---|---|
| 2026-11-10 | `ca11083` | Created (91 lines): PA#2 stack, CSS and HTML rules, never list, delivery order. | Start of PA#2. Written from the rubric and the brief before any code. |
| 2026-11-10 | `f6914f7` | Changed: items that lead nowhere are greyed-out text (`is-disabled`), not plain text marked "chưa có". Added: page 1 shows no names; the disabled chat box keeps its label. | Incident: the assistant first wrote dead items as plain text marked "chưa có". AI-LOG 2026-11-10 "plan, rules file and opening brief". |
| 2026-11-10 | `62e0f4b` | Changed: "page 1 shows no names" became "the site has accounts, the signed-in name is in the nav". | Decision of the day, made while adding the account box on the admin page. |
| 2026-11-30 | `f58f099` | Rewritten for PA#3: static-page CSS and HTML rules removed, React and `docs/api` rules added. | Start of PA#3 (AI-LOG 2026-11-30, Slice 0). |
| 2026-11-30 | `57907df` | Changed: booking status list gained `Đã hủy`. | Contract part 2 needed the cancelled status (Slice 2). |
| 2026-12-10 | `c06829a` | Added: the PA#4 section (server stack, order of work, never list). | Start of PA#4. |
| 2026-12-22 | `9f2bc7a` | Rewritten: server rules and the never list merged with the front-end rules, a definition of done added (tests, contract, history scan, dist check). | Slice 10 of PA#4: AI-LOG 2026-12-22 says the rules file and the docs were updated from the progress of the project. |
| 2026-12-28 | `3b93e9b` | Rewritten to 573 words: stack, one commands table, conventions, never list. Added to the never list: weaken a gate only with the reason written; no `eslint-disable`; no history rewrite. | PA#5 asks for a two-minute read and the same commands as this file. The gate and history lines come from the PA#5 rules, not from an incident. |
| 2026-12-29 | `b68454f` | Added: import paths match the file name letter for letter. | Incident: `AdminInBox.jsx` failed the Linux build in CI (`c699c45`); the same class as `0930cba`. AI-LOG 2026-12-29. |
| 2026-12-29 | `b68454f` | Added: a check script must be seen failing once. | Incident: `check-contract.sh` could never fail (`3fb885e`). AI-LOG 2026-12-29. |
| 2026-12-29 | `b68454f` | Added: no secret-looking text in test source; build it at run time. | Incident: the history gate flagged the test strings of `c7f73f6` (fixed in `9153d53`), and earlier `2815fe7` (fixed in `9f2bc7a`); the same class again in `17288a2`. AI-LOG 2026-12-29. |
| 2026-12-29 | `1436294` | Added to the never list: calling the payment gateway outside its sandbox, or sending a reminder to a real e-mail address; changing the database structure outside `server/src/db/schema.sql`. | The PA#5 rubric names both as the kind of line a never list about this product holds, and they are the human gates of section 6. A team decision, not an incident. |

## 5. Self-review

Four incidents, from PA#4 and PA#5. In each the assistant was wrong.

**1. Tests that did not test (PA#4, Slice 2A).**
- What happened: the assistant wrote two token tests with a default parameter (`token = thao`). Passing `undefined` to mean "no Authorization header" silently used the default, so the test sent a valid token and never proved a 401.
- Caught by: the assistant noticed two weak tests while writing the next ones (AI-LOG 2026-12-12), and the token error showed again in Slice 2B when the code met the tests. Not an automated gate.
- Fix: `e861e46` (a `null` means "no header"; `who()` helper in `proposals.test.js` and `schedule.test.js`).
- Rule: no new line. The existing order of work (test red for the right reason) and the diff-reading rule are what caught it.

**2. Secret-looking text in a test (PA#4, then PA#5).**
- What happened: the S2 test of PA#4 wrote `JWT_SECRET=<32 characters>` straight into `security.test.js` (`2815fe7`). In PA#5 the assistant wrote literal connection strings with a made-up user and password into the new S2 tests (`c7f73f6`). A third time, the assistant's own first `HARNESS.md` (`17288a2`) quoted such strings to explain the incident, and the gate went red on it, on the `demo/red-gates` run and on `main`.
- Caught by: the history gate (`scan-history.sh`, local and CI job `history`), all three times.
- Fix: `9f2bc7a` (PA#4: the value is built at run time); `9153d53` (PA#5: the same for the connection strings); for `17288a2`, the quoted strings were removed from this file and an allow line was added with its reason in `ba24e85`, because the old commit cannot be changed. The old commits cannot be changed, so two allow-list lines were added with their reasons (see Weakened gates).
- Rule: row `b68454f` of the timeline, "no secret-looking text in test source".

**3. Import written with the wrong letter case (PA#4, then PA#5).**
- What happened: `main.jsx` imported `./App.jsx` while the file is `app.jsx` (`0930cba`, PA#4). In PA#5 `app.jsx` imported `./pages/AdminInbox.jsx` while the file is `AdminInBox.jsx`. macOS ignores case, so it ran on my computer.
- Caught by: the first time, a build on Linux run by the assistant in its own workspace; the second time, the CI job `client`, step "Gate - build on Linux" (red on `ef2d1f8`).
- Fix: `0930cba`, then `c699c45`.
- Rule: row `b68454f`, "import paths match the file name letter for letter".

**4. A check that could not fail (PA#4 script, found in PA#5).**
- What happened: the assistant wrote `check-contract.sh` as `... | tail -1 || fail=1`. The exit code was that of `tail`, so the script printed failures and still returned 0, and CI would have stayed green over a broken contract.
- Caught by: reading the script before putting it in CI. This is not an automated gate; no gate could have caught it. After the fix the assistant changed one example to `HTTP/1.1 418` in its own copy: the script printed `1 FAIL` and exited 1; the change was not committed. A committed demonstration is on branch `demo/red-gates`, commit `0016720`.
- Fix: `3fb885e` (the exit code is saved before the pipe).
- Rule: row `b68454f`, "a check script must be seen failing once".

## 6. Human gates

Steps that cannot be undone with one command, or that I kept because I did not yet understand them. The assistant does none of them.

| Step | Who ran it | Where it is recorded |
|---|---|---|
| Reset the database (`npm run seed`, `npm test`, `check-contract.sh` drop and recreate tables) | me, on a local or test database only | `CLAUDE.md` Commands ("never point them at the development database"); `tools/pre-zip.sh` refuses to start without an explicit `DATABASE_URL`; CI uses a throwaway PostgreSQL service |
| Push to `main` or any branch | me; the assistant has no access to the repository | the commit author (all commits are mine, `git log`); CI runs on every push and its result is on the Actions page |
| Real credentials: VNPay sandbox terminal code and hash secret, SMTP settings, `JWT_SECRET` | me, in my own `.env` | never list (first line); `.env.example` has placeholders only; the history gate would go red on a committed value |
| A payment outside the gateway's sandbox, or a reminder to a real e-mail address | never done: `VNP_URL` is the sandbox address and reminders went to a local test sink | never list (gateway line); `AI-LOG.md` Slice 4A (simulated signature) and Slice 7B (reminders) |
| A new line in `scan-history.allow` | me | the reason is on the line itself; `git log -- server/scripts/scan-history.allow` |
| Reading `git diff -- server/test docs/api server/src/db/data` after every request | me | `CLAUDE.md` Conventions; the `Changed` line of each `AI-LOG.md` entry |
| The tag `final`, `tools/pre-zip.sh` and the zip | me | `tools/pre-zip.sh` stops if the tag is missing or not on the last commit |

Work I kept for myself:
- Deciding what to delete from the repository (the prototype pages, `brief.md`, the `checks` folder, unused pages): `AI-LOG.md` 2026-12-22 "Cleanup from previous iteration", `Tool: do it by self`, and 2026-12-26 "Removed unused pages in Client".
- Choosing the test command: the assistant suggested a separate `npm test` for each feature; I rejected it because one general `npm test` is faster and more useful here. `AI-LOG.md` 2026-12-19 Slice 7B, `Rejected`.

## 7. What we would change

The first gate I would set up on the next project is CI that builds the client on Linux and runs the formatter check and the tests on every push, on the first day. The first run on GitHub (`ef2d1f8`, 28 December) found problems that had been sitting in the code for weeks and that never showed on my Mac: the case-sensitive import of `AdminInBox.jsx` (the same class as `0930cba` six days earlier), code that did not follow one format, and lint errors. Because CI came after PA#4 was handed in, no earlier milestone has a CI run, and the rules-file lines for these incidents were written at the end instead of the day each happened. I would also run each script that can fail once on purpose before trusting it (incident 4), and protect `main` so only a green run can be merged.
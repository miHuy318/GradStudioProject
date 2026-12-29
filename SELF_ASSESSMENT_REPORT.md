# Self-assessment: PA#5 Harness and AI dossier

Submitted by: 24120321 - Bùi Ngọc Minh Huy
Total I claim: 75 / 100

Numbers below come from `checks/gates-final.txt`: every gate run from a fresh clone at the tag `final`, on an empty PostgreSQL 16 database. The CI runs are on the Actions page of the repository (`checks/ci-runs.png` is a screenshot of it).

[Github repo](https://github.com/miHuy318/GradStudioProject)

| Criterion | Max | I claim | Evidence |
|---|---|---|---|
| 1. The rules file and how it changed | 15 | 13 | `CLAUDE.md` is 54 lines: stack, one commands table (the same commands as `HARNESS.md` sections 2 and 3), conventions and a never list (secrets, CORS, string-built queries, edited tests, gateway outside its sandbox, weakened gates, history rewrites). It was changed on 10 Nov, 30 Nov, 10 Dec, 22 Dec, 28 Dec and 29 Dec; each change is a row of the timeline in `HARNESS.md` section 4 with its commit and cause. Three lines trace to incidents (`HARNESS.md` section 5, incidents 2, 3 and 4), and the 10 Nov change traces to the first entry of `AI-LOG.md`. Gap: the causes of three early rows (`62e0f4b`, `f58f099`, `57907df`) are team decisions read back from the commits, not incidents; the rules file was shortened only in PA#5 |
| 2. Gates that run and can fail | 25 | 19 | Seven gates, one command each, listed in `HARNESS.md` section 2 with tool, place, adding commit and a red run: format and lint (server and client), tests, contract examples, client build, `client/dist` is current, history scan. CI (`.github/workflows/ci.yml`, four jobs on every push) went red on its first run (`ef2d1f8`: format, lint and the Linux build) and green after `6e99494`, `bc2a3b9` and `c699c45`. The `history` job went red again on `17288a2` and was fixed with an allow line with its reason. The nine gates run in one go with `tools/run-gates.sh`. The contract, client lint and dist gates were never red on real code: their red run is the labelled demonstration branch `demo/red-gates` (`0016720`, three red jobs, never merged). Five allow-list lines and two older `eslint-disable` comments are weakened gates, each with its reason written in `HARNESS.md` section 2. Gap: CI exists only since 28 Dec, so every CI run belongs to one milestone; the tests were red only locally (`f9531f4`) |
| 3. Self-review: what the harness caught | 25 | 20 | Four incidents from PA#4 and PA#5 in `HARNESS.md` section 5, each with the commit of the fix and the rule or the reason for none. Caught by an automated gate: secret-looking text in a test (history gate: `2815fe7`, fixed in `9f2bc7a`; `c7f73f6`, fixed in `9153d53`; `17288a2`), the import written with the wrong letter case (Linux build in CI: `0930cba`, `c699c45`). Gap: the weak token tests (`e861e46`) were noticed by the assistant itself and by a later test run, and the script that could never fail (`3fb885e`) was found by reading, so those two are not automated; no incident comes from PA#2 or PA#3 |
| 4. AI-LOG.md for the whole project | 20 | 13 | One file at the root, entries dated and in order for PA#2, PA#3, PA#4 and PA#5, growing with the work (`git log --follow AI-LOG.md`). The entries handed in earlier are kept; later corrections are new dated lines. Gap: many PA#3 and PA#4 entries have a thin `Changed` and `Rejected` ("nothing", "all kept"); some PA#2 and PA#3 text still says `TODO` where I did not fill it in at the time; the PA#2 entries were written the same day as the work, in one evening |
| 5. Human gates | 10 | 8 | `HARNESS.md` section 6 lists the steps that cannot be undone with one command (reset of the database, push to `main`, real credentials, real e-mail and payment, adding to the allow list, the zip), who ran each and where it is recorded: the commit author (one author, `git log`), a line of the never list, the allow-list reasons, the CI settings. It names work I kept for myself and why, with the matching `Tool: none` and `Rejected` entries in `AI-LOG.md`. No secret was ever committed: the scan over every commit of every branch is clean (`checks/gates-final.txt`), `.env.example` holds placeholders only. Gap: nothing stops the assistant from running a command on my computer; the rule is the never list and my reading of each diff |
| 6. Commit history of the harness | 5 | 2 | Each rules-file change, gate and AI-LOG entry has commits with a message that says what changed (`git log -- CLAUDE.md`, `git log -- .github`), and the CI fixes are separate commits. Gap: most of the harness was built from 26 to 29 Dec, near the end; AI-LOG entries are often in the same commit as the code; the three new rules lines are one commit; `HARNESS.md` was committed once by mistake before its placeholders were filled |

## What we did not manage

- Gates in PA#2 to PA#4: CI, the formatter and the linter were added after PA#4 was handed in, so the harness has no CI run from an earlier milestone, and the incidents of PA#2 and PA#3 are not in the self-review.
- A real red run for the contract, client lint and `client/dist` gates: they have only the demonstration on `demo/red-gates`.
- A local hook (pre-commit) for the quick gates; the case-sensitive import was found by CI, not on my machine.
- A type checker.
- `AI-LOG.md` entries written at the time for every PA#3 and PA#4 slice with a full `Changed` and `Rejected`.
- Branch protection on `main`.

## What I would do differently

- Set up CI and the formatter check on the first day of PA#2, so that every milestone has a red and a green run.
- Write each rules-file line the day the incident happens, with its AI-LOG entry in the same commit.
- Run the first CI run before building more on top of the code, so that the Linux import and the unchecked script show up in week one.
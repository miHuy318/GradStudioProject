# brief.md: what was given to the assistant (PA#4)

This file replaces the PA#3 one, which stays in the git history. The prompts are pasted as they were sent, in the order sent, with my spelling. The assistant was Claude, in one long chat, one slice per request. Attachments are named in brackets. The assistant also read `CLAUDE.md` at the repository root; its PA#4 version (server stack, never list, order of work, definition of done) was written in Slice 10, so before that the constraints reached the assistant through the PA#4 rubric attached to Prompt 1 and through my prompts below.

What the attached rubric handed over (it is the source of truth for PA#4): the contract in `docs/api/`, the rules R1-R9, the five flaws S1-S5, the database (PostgreSQL), the demo accounts, `.env.example` and its variables, `npm ci --ignore-scripts` (so no package with an install script), `npm test` on an empty database, a fresh seed before each contract file, the repository layout and `BACKEND.md`.

---

## Prompt 1: the new assignment

(Attached: the PA#4 rubric, `PA4-rubric-express-back-end.pdf`.)

> New assignment. Read and give summary, also plan the slice.

## Prompt 2: my answers to the plan's six questions

> 1. VNPay 2. that fine by me 3. okay 4. okay 5. Yes 6. Postgres 16 then. Also if you are wondering. The previous paperwork is already done so you don't really need to care about that anymore (PA#03)

The decisions in those answers: the payment gateway is VNPay's sandbox; the libraries are plain `pg`, `bcryptjs`, `jsonwebtoken`, `multer` (with our own check of the first bytes), `nodemailer` and `node:test`; uploads go in a folder (`UPLOAD_DIR`); reminders run through `npm run reminders` and an in-server scheduler; PostgreSQL 16 for local work.

## Prompts 3 to 8: the first slices (setup, sign-in, catalogue, chat, schedule)

> continue

> what the docker file for ? Starting the Postgres ?

> ok it run perfectly as normal. lets go to slice 2

> Go to step B. Also I mean slice 1 I apologized

> OK I apply all your change How could I check if the database is seeded ? ( No commit yet)

> ok I can see it running now. All test case passed but the .env.example failed due to no actual file exists, this for given and expected so the code has no problem at least for test. Production (run in real time) also work, log in return token. Next slice if no question is left.

## Prompts 9 to 14: sending the files, reading a failing run, moving on

(Attached: `Archive.zip` with `docs/api/`, `server.zip` with `server/` without `node_modules`.)

> @Archive.zip @server.zip ok Archive.zip should be all the docs/api and server.zip should be all the server/ without the node_modules. Will these be fine

> When I apply your changes it has 59 tests with 21 passed and 38 failed at the error that said : [the error text about the missing `boom` path was pasted here]

> ok let go to the next slice. I fine with those above, I just wondering so it not a bug.

> Where does the new file goes ?

> ok let go to the next slice all 59 tests passed.

> ok let go to the next slice

## Prompt 15: payments, written to keep the gateway out of the code

> for the VNPay Sandbox make it use the .env type to link it avoid hard coding. I haven't test but I think you should move to slice 4A and B then I will check if anything is not right, is that okay ? For now local signer is decent but make sure to not make it complex.

## Prompts 16 to 22: payments follow-ups, gallery, uploads, reminders and admin

> Continue

> The reminder don't get a test cases ? Can you split this into multiple commit (minimum 2).

> Does we have new .env format for the payment option ?

> what the script folder for ? Does the test case use them and how can I use them ?

> Ok let move on to slices 5

> Ok lets go to next slice

> Ok let go to the next slice

## Prompts 23 and 24: the feedback of the graded PA#3 and PA#2

> Let for now temporary stop the slice progress. We has some feedback ( that isn't me) since the previous is graded. [the PA#3 83/100 and PA#2 87/100 feedback text was pasted here] Can we improve our doing by this feedback ?

> The due date has been moved to 23 so its fine. I also finishes slice 7 let move in slice 8 I hope you keep those feedback in mind.

What the feedback changed from Slice 8 on: rebuild `client/dist` as the last step and check it; every `AI-LOG.md` entry names the check that caught each problem; no TODO lines in the paperwork; routes tables list real paths; 44 px tap targets at 360 px; one Retry per screen; each commit does one thing; an honest self-assessment.

## Prompts 25 to 29: security, front end, and the paperwork

(Attached with the first of these: `client.zip`, the whole `client/` folder.)

> @client.zip The file I send you should be all the client folder. I havent add the slice 8 yet, I will wait for your slice 9 then I will add slice 8 to my actual repo.

> continue

> Um what those index-<randomletters> with js and css that you send me ? Is that an error ?

> Can you show where each new file go to ? (Include updated file to)

> Ok let move on to the next slice

(After the fourth of these came three short questions: about `client/dist` being rebuilt, about the `index.html` that points at it, and whether to ignore it in git. `FRONTEND.md` was attached again for the assistant to update, and the last prompt above came after it.)

---

## How done was checked (what I asked for and read after each slice)

- `npm ci --ignore-scripts` and `npm test` in `server/`: no failure, no `.skip`, `.only` or `todo`.
- `npm run seed`, `npm start`, and the contract files of `docs/api/` one by one, each on a fresh seed (`server/scripts/check-contract.sh`).
- The checks of `BACKEND.md` section 5 for the rule or flaw of the slice.
- `git diff -- server/test docs/api` after each request, to see that the assistant did not change a test or the contract to make something pass.
- `bash server/scripts/scan-history.sh` before the zip; `bash tools/check-dist.sh` after the last build of `client/dist`.
# AI-LOG.md

One entry per task where an assistant did part of the work. Written as I go.

## 2026-11-10: plan, rules file and opening brief
Tool: Claude (chat).
Asked for: an overview and a step plan from the rubric and the GradStudio brief, then `CLAUDE.md`, `brief.md` and this log.
Kept: the stack (static HTML, one `style.css`, no JavaScript), the spacing scale, the never list and the delivery order (one slice at a time).
Changed: it first wrote dead items as plain text marked "chưa có". I asked for greyed-out text or fake data instead, and the rule in `CLAUDE.md` was changed.
Rejected: nothing in this task.

## 2026-11-10: layout options and `style.css`
Tool: Claude (chat).
Asked for: a sketch page with three layout options per page, then `style.css` for the layouts I picked.
Kept: the mobile-first approach, 44px tap targets, the table wrapper and the tokens.
Changed: I picked my own mix per page (1B, 2B with chat and form together, 3C with the card on the right) instead of its recommendations (1C, 2C, 3C).
Rejected: its suggested layouts 1C, 2C and 3C.

## 2026-11-10: `index.html`
Tool: Claude (chat).
Asked for: page 1 (services and chat) in the 1B layout.
Kept: the three service cards, the chat in normal page flow, the disabled send button.
Changed: (1) the nav links had the browser underline plus the blue bar under the current page; found by looking at the page, removed the underline. (2) The layout ratio switched at 1280px, so the chat jumped bigger when I shrank the window; found by resizing the window, fixed by keeping one ratio from 768px up. (3) It put a customer name and subject above the chat although there is no sign-in at that point; I asked to remove them. (4) The chat box was only as tall as its two messages; I asked for it to stretch to the bottom of the row. (5) The send button was on its own line; moved onto the input line. (6) I asked for the next-role link to move into the chat reply, and for an account box in the nav.
Rejected: its long "Chưa gửi được…" paragraph under the chat; replaced by a greyed-out input. It also warned me that removing the note and the label completely would break the rubric, so I kept the visible label and the short note as placeholder.

## 2026-11-10: `admin.html`
Tool: Claude (chat).
Asked for: page 2 (conversation list, chat, Booking mới form, resource timetable) in my chosen layout.
Kept: the conversation statuses, the clash note wording, the disabled send button, the table inside a scrolling wrapper.
Changed: (1) the list/chat and form/timetable were separate boxes; I asked to group them into two boxes and later side by side at 1280px. (2) Status badges had different widths; found by looking, the cause was the grid stretching them to the longest line, fixed with `justify-items: start`. (3) Form fields had different heights (one field looked huge); found by looking at the desktop width, the cause was grid items stretching to the tallest one, fixed with `align-items: start`. (4) The "Gợi ý giờ trống" box stuck out on desktop and made the page longer; I asked to remove it, and it kept the suggested time as one sentence in the clash note to keep the feature. (5) The timetable had hours down the side; I asked for hours fixed across the top. (6) The booking was asking for a customer; I asked to link it to the open conversation instead. (7) I asked to move the clash warning into the Booking form. (8) I asked for an admin account box in the nav and to link back to Linh through her name in the conversation list instead of a nav link.
Rejected: the separate suggested-times section, and the "Phân công" input field (turned into one line of text).

## 2026-11-10: `bookings.html`
Tool: Claude (chat).
Asked for: page 3 (review the appointment and pay the deposit).
Kept: the timeline with 09:00 struck out, the booking card with price, deposit and remaining, the disabled pay button with its note.
Changed: (1) it used a week strip that copies the brief too closely; I asked for a date row with the selected date in the middle, enlarged, the others smaller and fainter, plus previous/next buttons (greyed out, noted). (2) I asked for booking status steps in the card. (3) I asked for an account box (avatar, name, role) in the nav. (4) I asked to remove all comments from the code, since `PROTOTYPE.md` explains the choices.
Rejected: the map, "Xem đường đi" and the status filter tabs (they lead nowhere).

## 2026-11-10: `PROTOTYPE.md`
Tool: Claude (chat).
Asked for: the six sections from the rubric, filled from our decisions.
Kept: TODO after I read it against the pages.
Changed: TODO (team names and IDs are still TBD).
Rejected: TODO.

## Checks I ran
- W3C checker (validator.w3.org/nu, file upload) on all three pages: reported 0 errors. Result saved in `checks/`: TODO.
- Widths 360 / 768 / 1280 with JavaScript off, the two Console lines and `clientWidth`: TODO, write what each page printed and what I fixed.

## PA#3

### 2026-11-30: Slice 0, plan and setup files
Tool: Claude (chat).
Asked for: a summary of the PA#3 rubric, a plan split into slices, then the rules file, brief and FRONTEND.md skeleton.
Kept: the contract-first slice order, the stack (React, Vite, React Router, plain CSS), the routes draft and decisions D1-D6.
Changed: I told it to record our own product owner decisions instead of searching the course posts, and to keep names and IDs as TBD.
Rejected: nothing yet. Checks: none, these are documents only.

### 2026-11-30: Slice 1 – contract part 1 (README, auth, catalogue, chat).
Tool: Claude.
Asked for: the API contract written first, in numbered per-resource files so the checker sends examples in flow order.
Kept: the full endpoint table up front; one error shape; … for fields that can be an object or null.
Changed: the draft for `03-chat.md` had a garbled sentence about the `Đang tư vấn` status. I caught it on rereading and the assistance fixed it.
Rejected: nothing.
Checks run: No contract-check was ran because nothing will listen to it.

### 2026-11-30: Slice 2 – contract part 2 (04–10) and FRONTEND.md routes and decisions.
Tool: Claude
Asked for: the remaining resource files, written so the examples run in flow order on one fresh mock, plus the Routes table with its endpoints.
Kept: the endpoint table from Slice 1 unchanged (36 rows); examples ordered so the story runs end to end: proposal declined, then agreed, then booking GS-1024, then failed deposit, then retried deposit, then remaining paid, then received.
Changed: Assistance added a seeded booking GS-1021 so the cancel and change-time examples do not break the later G9 examples; I also stated the rule that a booking's jobs disappear when it is cancelled.
Rejected: nothing.
Checks run: Outside of format check, no contract-check was ran.

### 2026-11-30: Slice 3 – mock server.
Tool: Claude
Asked for: a Node-only mock with four modes that answers exactly as docs/api/ says.
Kept: one in-memory state, tokens token-<user id>, one log line per request.
Changed: the first checker run had 17 failures, all caused by one example in the wrong order in 03-chat.md; the checker's notes also showed that three sentences in the contract did not match the examples (bookings holding time, reminder timing, message with both text and request). Assistance fixed the contract, each fix with a ## Changes line.
Rejected: nothing.
Checks run: contract-check on a fresh mock (92/92, 0 FAIL) for both I and the assitance; the four modes with curl.

### 2026-12-1 Slice 4 – client scaffold. 
Tool: Claude
Asked for: Vite app, proxy, auth context, route guards, login, navigation, not-found, shared hooks and form helpers, PA#2 tokens, sample SVGs. 
Kept: all of it. 
Changed: Small mistake about loading the SVGs (wrong path), move to the correct folder.
Rejected: nothing. 
Checks run: `npm run build` success and `npm run dev` run as expected

### 2026-12-1 Slice 5 – G1 home and G2 sign-in. 
Tool: Claude
Asked for: the public catalogue with the three data states and the sign-in screen.
Kept: five separate requests on the home page. 
Changed: The `Đăng Xuất` button is a inside tab in the AccountMenu (new) instead of a dedicated tab it self. This is to avoid pressing the button by accident.
Rejected: nothing.
Checks run: `npm run build` success and `npm run dev` run as expected
TODO : Add a conformation pop ups. 

### 2026-12-2 Slice 6 – customer chat (G3, G6). 
Tool: Claude
Asked for: the customer's conversation, message form, booking request form, and answering a proposal. Kept: separate requests for conversations, services and extras, each with its own three states.
Changed : (1) the message list grew the page instead of scrolling in its own box; it now has a fixed-height scrolling box. (2) Enter added a new line instead of sending; Enter now sends, Shift + Enter adds a line, and Enter is ignored while an input method is composing. (3) The list did not move to the newest message; it now scrolls to it on open and after each message.
Rejected: nothing.
Checks run: `npm run build` success and the changes also applied correctly.

### 2026-12-2 Slice A – admin chat, schedule check, proposal, booking (G4, G5, G6). 
Tool: Claude
Asked for: inbox, conversation screen with reply, clash check, propose a time, and Tạo booking disabled until the customer agrees. 
Kept: the pre-fill from the customer's request; the booking uses the agreed proposal's date and slots. Changed: useForm got a second-button handler for "Kiểm tra lịch". Also fix incorrect path to the samples SVGs.
Rejected: nothing. 
Checks run: build and run normally.

### 2026-12-2 Slice B – customer bookings, payment, reminders, gallery (G7, G9).
Tool: Claude
Asked for: booking list and detail, test payment page with failure and retry, reminders, photo selection, remaining payment and Nhận ảnh. 
Kept: one shared useStartPayment hook for both payments; failed payment keeps Chờ cọc 30%. 
Changed: nothing.
Rejected: nothing.
Checks run: build and run normally

### 2026-12-2 Slice C - admin bookings, staff jobs and superadmin screens (G8, G10, G11)
Tool: Claude
Asked: staff job screens with status advance and preview upload, admin booking list and detail (change time, cancel, final link), and superadmin admins and settings, all against docs/api/ with no contract or mock edits.
Changed: SchedulePanel was refactored into a shared ScheduleForm so the booking change-time reuses it, and this is a regression risk for the G5 proposal screen. Two bugs caught by my browser check were asked to fixed:
- The "saved" message on the final-link form disappeared because a key remounted it.
- The clash-check result printed "Không trùng lịch." twice.
Rejected: a first draft passed update functions to setData, but our useApi only accepts a value, so it was rewritten.
- Check run: build and run normally

### 2026-12-8 : Update the HomePage
Tool: Claude
Asked for: All section in the HomePage tab merged into one components so you don't have to retry multiple times. `AccountMenu` also now at the same line as the logo "Gradstudio" on smaller screen sizes. Replacing the `Đăng Nhập` tab (removing it) to AccountMenu.  
Kept : All the updated files
Changed : The above fact is considered changes to the frontend.

### 2026-12-8 : Improve the UX
Tool: Claude
Asked for: 
- Merge-retry : Any pages that required you to retry multiple times will be merged into 1.
- Chat : Now regularly refresh every 6 seconds instead of manually pressing the update button.
- ChatBox : Remove the resize feature for the input field. Chatbox now expand to match it adjacent section on bigger screen.
- Removed `PlaceHolder.jsx`
Kept : All the updated file. 
Changed : The above fact is considered changes to the frontend.

### 2026-12-10 : Optimize style.css
Tool: Claude
Asked for: Shorten the style.css
Changed : From 524 to 368 lines for style.css and update to the AccountMenu.

## PA#4

### 2026-12-10 : Preparation for PA#4
Tool: Claude
Asked for: Update the docs/api to handle new feature and new `BACKEND.md`
Kept: The updated docs and a template for `BACKEND.md`.

### 2026-12-10 : Slice 0, the root/scaffold for the server folder
Tool: Claude
Asked for: create temporary template or bases for the backend lies.
Kept: The `server/` folder.
Changes: Certain .env aspect was slightly changed.

### 2026-12-10 : Slice 1A, The test case for backend, no code yet
Tool: Claude
Asked for: create test case for the backend, watch out for the S1-S5 in the rubric.
- All failed since no code yet.

### 2026-12-12 : Slice 1B, The backend with Postgres database.
Tool: Claude
Asked for: A runnable backend with simple security (token based) and a seeded data script
Kept: All the new file in `server/src`.
Test: All test case but the .env cases passed. .env case failed due to no actual file exists not actual flaws.
ProductionTest : run the backend, using `curl` and return the expected result.

### 2026-12-12 : Slice 2A, The test case for backend 2, catalogue, chat, proposals, agreement and the R1 schedule check.
Tool: Claude
Asked for: create test case for the backend, watch out fot S1-S5 now about catalouge, chat, proposals, agreement and R1 schedule check, follow the docs.
Kept: All the new file in `server/test`
Changed: `erros.test.js` was empty and incorretly named. Now it updated to be correct (`errors.test.js`). New .env.example for template. `03-chat.md` was updated to the a certain part of the PA#04 differ the contract.
While creating new file, Assitance notice 2 test cases was incorrect and weak. All those 2 has been updated to be more stricter.
Test: All new 38 test cases failed as expected.

### 2026-12-13 : Slice 2B, Implement follow the test case 2.
Tool: Claude
Asked for: From the test case 2, implement/ create feature for the server source.
Kept: All the new files and update to the server source folder.
Changed: some of the test cases above found to be incorrect. Token related error now fixed.
Test: All test cases (59) passed.

### 2026-12-15 : Slice 3A, Test case for backend 3, booking, changing booking and job.
Tool: Claude
Asked for: From the contract, create the test cases for the following feature : Booking, ChangingBooking and Jobs.
Kept : All new test cases are kept. Total up to 89 tests cases
Changed: Updated the contract 05-Booking.md to match the rubric.
Test: 60 passed from the previous one and an extra ones all others faild since no code yet.
One test passes right now: R2 a booking waiting for its deposit does not hold the time yet. It only checks the schedule check, which already works, so it protects against a regression but doesn't prove anything new.

### 2026-12-15 : Slice 3B, Implement feature for the backend test case 3.
Tool: Claude
Asked for: From those tests case above, implement those feature to the server source code.
Kept : all new routes and update to the main app and schema.
Changed: Issue already catched at above commit while running this.
Test : `npm build` show all 89 tests passed. 

### 2026-12-15 : Slice 4A, Update the contract and Test case for backend 4, Payment options and Reminder.
Tool: Claude
Asked for: Updating the contract for payment related function. And from the newly update contract make the tests cases to implement payment and reminder. For now simulated the signed. You can append the real sandbox later
Kept: All the update to the contract and the tests cases, now go up to 110 tests cases.
Rejected: The test case was for originally expected a signed from VNPay but has to be postponed and use a simulate signed instead. Assistance was asked to make a way to insert them through .env later.

### 2026-12-15 : Slice 4B, Implement payment and reminder feature to the backend.
Tool: Claude
Asked for: From the test cases, implements those features to the source code fo backend.
Kept: Update the backend source code and new payment file. Additionally new script file for the test cases use to simulate payment.
Change: The .env section about payment now should link if possible.
Test: `npm build` show all 110 test cases passed.

### 2026-12-15 : Slice 5A, Update to the contract and create test case for Gallery features.
Tool: Claude
Asked for: Update the contract for the gallery features. Create test cases for the gallery features.
Kept: Update to contract and BACKEND.md and 1 new test files.
Test : Now go up to 119 test cases.

### 2026-12-15 : Slice 5B, Implement the Gallery feature.
Tool: Claude
Asked for: For the contract and test cases, implement the gallery features.
Kept: new routes file and changes to the app.js
Test: All 119 test passed.

### 2026-12-15 : Slice 6A, Update to the contract and create test case for the Upload features.
Tool: Claude
Asked for: Updating the contract for Gallery which has the upload features, and then create the test case for it.
Kept : All update to the contract and BACKEND.md, one new test file.
Test: Now go up to 128 test cases.

### 2026-12-15 : Slice 6B, Implement the Upload features
Tool: Claude
Asked for: From the contract and test cases, implement upload to the gallery function in backend.
Kept: All update file to routes.
Test: All 128 test passed.

### 2026-12-19 : Slice 7A, Update to the contract and create test case for the Reminder (mailling process), admin accounts and settings
Tool: Claude
Asked for: Update the contract for the new feature. Then create test cases for Reminder (mail), admin accounts and settings.
Kept: All new test cases and changes to the contract
Test: Now up to 136 tests.
Changes : It was actually 146 tests, due to a missing file, the extra tests was ignored and not counted.

### 2026-12-19 : Slice 7B, Implement the Reminder (mail), admin accounts and settings.
Tool: Claude
Asked for: From the test cases and contract implement reminder (the mail process), admin accounts and settings.
Kept : New `src/reminders` and update to route, core root file
Changed : Assistance add moving and cancelling to the reminders, no contract specify this but without it, changes to the booking will email the old times.
Rejected : A npm test for just the email feature suggest by the Assistance. I rejected it since its use case not worth it for it effectiveness. Or simply `npm test` is just more general and faster. the ones that assistance suggest took 3 minutes every tests just for 1 features.
Reason : This comit change a lot of core code for backend due to reminder required others function to activate.
Test: `npm test` show all 146 tests passed.

### 2026-12-21 : Slice 8A, Security backend test cases.
Tool: Claude
Asked for: A check to security, avoiding "falling for the oldest trick in the book" codes.
Kept : Single new test cases.
Tests: Now up to 156 test cases

### 2026-12-21 : Slice 8B, Improve routing and update S1-S4 for security.
Tool: Claude
Asked for: based on the above test cases, update route that may be unsafe, also changes the BACKEND.md to reflect this.
Kept : Changes to routes and a new script.
Changes : the `server/src/script` changes to `server/src/scripts`. Since the security test cases use it. At first this was a personal script file so naming was missing an `s` now fixed.
Test : All test 156 passed.

### 2026-12-22 : Patch 
Changed: when preparing go to slice 9, I notice in the `./client/main.jsx` import `./App.jsx` but it actually named `app.js` which refuse to build on Linux but build and run normal in MacOS which I currently using. 
Decision : It now import `./app.jsx` instead.

### 2026-12-22 : Slice 9, Update FRONTEND to use the BACKEND
Tool: Claude
Asked for: Update the FrontEnd to use the newly make Backend codebase. While at its, rebuild the `client/dist` as instructed based on feedback.
Kept: All update and new files to `client` and update the FRONTEND.md.

### 2026-12-22 : Cleanup from previous iteration.
Tool: do it by self.
Action: 
- Removed all the prototype html that in the root folder.
- Removed brief.md since it similar to CLAUDE.md or something like that.
- Removed the `checks` folder since it belong to an iteration that is finishes.

### 2026-12-22 : Slice 10, Update main contract and prepare to handle in.
Tool: Claude
Asked for: Update `CLAUDE.md`, `BACKEND.md`, `FRONTEND.md` nd create new `brief.md` base on the progress of this project
Kept: All update to those files and `brief.md`.

### 2026-12-22 : PA04 SELF_ASSESSMENT.md
The report is now for PA04 (replace them from PA03)
- Also removed `./screenshots`, `style.css` which the previous cleanup didn't. `./mock` is kept. (mainly to make the project file lighter)
- Rename certain files.
- The script `pre-zip.sh` still WIP, avoid using.

### 2026-12-26 : Removed unused pages in Client
Assistance found file that was used but now it don't anymore `client/src/pages/Pay.jsx`.
Action : Removed

### 2026-12-27 : Add quick script to install and uninstall node-modules
Tool: Claude
Asked for: a bash script that run `npm install` for both the server and client. a cleanup script also included which do the opposite, removing the `node_modules`.
Kept : The 2 new bash script file in `.\tools` with corresponding names (`install.sh` and `clean.sh`)

### 2026-12-27 : Server's and Client's formatter and lint 
Tool: Claude
Asked for: gates for the formatter and the linter in server/ and client/, each with one command, so the PA#5 harness has more than tests.
Kept: gates `eslint.config.js` for both server, client and `.prettierrc.json` in root. Runnable with `npm run lint`.
Note the lints are currently failing right and the fixes is later.
Changes : ESLint 10 was used as first but our React version didn't support it and go to 9 instead.

### 2026-12-28 : Server `scan-history` and `check-contract` bash script
Tool: Claude
Asked for: part of the CI flows, scan-history will read `ANY FILE` for potential secret (password, keys) that is public. Check-contract bash script fill look in docs folder for any error.
Kept : bash scripts in the `./server/scripts` and an allow file.
`scan-history.allow` is a file that check false positive, at this time in the commit. There 2 false positives, It can add more if there more false positives.
`check-contract` is now updated and fixes.
Patches : Update `security.test.js` to work with the CI.
Changes : Assistance at first create `scan-history.sh` but only read the first line and ignore the rest in the allow list. Assistance catched on and fixed.
Test: both script run and return no error.

### 2026-12-28 : The Github workflows ci YML
Tool: Claude
Asked for: Applies CI to the github repo. There is total 4 jobs for the CI. 
`server` : start a container, install, three gates : format check, lint , npm test.
`contract` : run the check-contract bash script
`client` : format check, lint, build and then check-dist.sh
`history` : run scan-history.

### 2026-12-28 : Update `CLAUDE.md`
Tool: Claude
Asked for: shorten the CLAUDE.md

### 2026-12-29 : Attempt to fix based on the CI workflows on Github.
Tool: Claude
Asked for: there 5 total patches current being done.
Patch 1 : the `AdminInbox.jsx` import problem (DONE + GREEN)
Patch 2 : `npm run format` for both server and client (DONE + GREEN)
Patch 3 : Lint patch (DONE + GREEN)
Patch 4 : rebuilt client/dist (DONE)
Patch 5 : scan-history.allow reason (DONE + GREEN)

### 2026-12-29 : Updating CLAUDE.md based on the CI workflows.
An entry for each section, putting here for the reason
- The import problem. 0930cba (App.jsx) and c699c45 (AdminInBox.jsx), both caught by the Linux build, the second by the red CI client job.
- The script always exited 0 problem. In commit 3fb885e check-contract.sh piped into tail, so it always exited 0.
- False flagging of test strings as secret problem. Using long string of text can be presume as a secret since they also a long string of random text. 

### 2026-12-29 : Update to the Client folder and HARNESS.md
Tool: Claude
Asked for: The structure of HARNESS.md based on the rubric and an fixes to `MessageLog.jsx` and `PayResult.jsx` in client that has existed since a long time.
Kept : The HARNESS.md and update to those 2 files above.
Test : After applied the fixes, `client` run `npm run format:check` and run prettier for lint. All of them do not trigger any warn anymore.

### 2026-12-29 : A demo branch to test red on Jobs
A new branch to test fail case on CI workflows. In that branch : 
- `docs/api/02-catalogue.md` at line 27 from (HTTP/1.1 200 OK) change to (HTTP/1.1 418 OK).
- A new file in Client source code `demo-red.js` which contain nothing but import.
- In `client/dist` a comment `<!- demo -->` was appended.
These should failed on tests.

### 2026-12-29 : Updating and Finishing HARNESS.md
Tool: Claude
**HARNESS:**
Asked for: the first full HARNESS.md.
Changed: the assistant's HARNESS.md quoted two example connection strings to explain an incident, and the history gate went red on 17288a2 (on demo/red-gates and on main). It was fixed with an allow line with its reason, and the strings were removed from the file in later commits.
Rejected: rewriting 17288a2. History is never rewritten.
Check that caught it: the history job in CI.
**Human gates, gateway line and self-assessment**
Asked for: the PA#5 SELF_ASSESSMENT_REPORT.md and a check of HARNESS.md against the rubric.
Changed: the assistant's first section 6 was a plain list with no "who ran it, where recorded", and section 7 was a list instead of one paragraph. Both were found by reading the rubric against the file. Fixed in section 6 (now a table) and section 7 (a paragraph).
Kept: the two new never-list lines (gateway sandbox, schema only in schema.sql) in a separate commit.
Rejected: nothing.
**tools/pre-zip.sh update**
Asked for: PA#5 checks in the pre-zip script.
Kept: a new step 2 (the dossier files exist and are committed, no leftover placeholder in HARNESS.md, every commit id it names exists), format and lint in the server and client steps, and a check that the tag final is on the last commit.
Test: run in a copy on an empty database. It stopped on missing files, a fake commit id, a placeholder, a missing tag and a tag behind the last commit. With everything in place it passed: 158 tests, all 10 contract files, a zip with .git.
Changed: nothing.

### 2026-12-29 : run-gates.sh script
Tool: Claude
Asked for: a script that run all nine gates. Mainly for easier access.
Fixes: fixed typo in HARNESS.md 

### Correction for the TODO in the AI-LOG part : 
I no longer remember, so I make no claim. It could have been already resolve but not documented or I forgot about it.


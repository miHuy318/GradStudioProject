# CLAUDE.md: GradStudio PA#3 (CSC13008)

Rules file for every assistant and every team member. Read it before changing anything.

The PA#2 static pages (`index.html`, `admin.html`, `bookings.html`, `style.css` at the repository root) are finished. Do not edit them and do not re-render them as the React app. Reuse only the look (the tokens in `style.css`).

## Project

A React front end for the whole GradStudio main flow (steps G1-G11, four roles: customer, admin, staff, superadmin), built against a written API contract and a mock server.

| Location | What it is |
|---|---|
| `docs/api/` | The API contract: `README.md` plus one file per resource. This is the thing to follow. |
| `mock/server.mjs`, `mock/data/` | The mock server. Node built-in modules only, no `npm install`. |
| `client/` | The React app (Vite). Source in `client/src/`, build in `client/dist/`. |
| `server/` | The Express API (PA#4). Source in `server/src/`, tests in `server/test/`. See the PA#4 section at the end. |
| `BACKEND.md` | Team, how to run, demo accounts, data model, rules and checks, uploads, sign-in, payments, decisions, not done. |
| `tools/contract-check.mjs` | The course's contract checker. Do not edit it. |
| `FRONTEND.md` | Team, how to run, demo accounts, routes, product owner decisions, libraries, not done. |
| `brief.md`, `AI-LOG.md`, `SELF_ASSESSMENT_REPORT.md` | What we gave the assistant, what it got wrong, our own marks. |

## Order of work (never reversed)

1. The contract in `docs/api/` is written and committed.
2. The mock is written and committed. `node tools/contract-check.mjs --base http://localhost:3001` passes on a freshly started mock.
3. Only then do screens call the API.

## Rules for the assistant

- **Follow `docs/api/`.** Call only endpoints that are in it, with the fields it names.
- **If an endpoint or a field is missing, stop and say so.** Do not invent it. Do not change the mock or the contract to match your code. The team changes `docs/api/` first (with a line in that file's `## Changes`), then `mock/`, then asks again.
- **Never edit `docs/api/` or `mock/` unless the request says so.** The team reads `git diff -- docs/api mock` after every request, and a change there that was not asked for is rejected.
- **Relative paths only:** `/api/...`, never `http://localhost:3001/...`. `client/vite.config.js` forwards `/api` to `http://localhost:3001` in both `server.proxy` and `preview.proxy`.
- **No data written into components.** Every package, conversation, booking, staff member, photo and reminder on a main-flow screen comes from the API.
- **Every screen that loads data has three states:** loading, error with a Retry button (loads again without reloading the page), and empty (a message, not a blank area). One request per thing the screen loads; none repeated while waiting.
- **One auth context** (`AuthProvider`, read through `useAuth`) holds the signed-in user and the token. The token is also kept in `localStorage` (`gradstudio.token`) so a reload or a direct open keeps the user; the user is restored through `GET /api/auth/me`. Signing out clears both. Every request after sign-in sends `Authorization: Bearer <token>`.
- **The role comes from the user the API returns,** never from the URL, a checkbox or a link.
- **Routing:** React Router with `BrowserRouter`. Moving between screens is a `<Link>` (`<a href>`) or a form's submit button. An unknown path shows a not-found screen. A protected route, signed out, goes to `/login` and, after sign-in, back to that route. A route of another role shows a "no permission" screen. After an action (sending a message, creating a booking, paying) the screen updates from the API's answer, without a page reload.
- **Forms:** every input has a visible `<label>`. Validate before sending, using what the contract requires (required, type, limits). After the first try show one message per field, next to it and tied to it (`aria-describedby`), so `Tab` reaches the message with the field. A `400` from the API shows its field messages on the matching fields. What the user typed stays after an error. The submit button is disabled while a request is out (no double submit). A file input checks type and size against the contract's limits before sending.
- **Stack:** React, Vite, React Router, plain CSS (tokens from `style.css`). No form library (small own helper), no data library (own `useApi` hook), no CSS framework, no Next.js, no Remix. **No new dependency without asking the team.** Every library is listed in `FRONTEND.md`.
- **The mock:** Node built-ins only. `MOCK_MODE` is `normal` (about 150 ms), `slow` (2 s), `error` (`500` with our error shape, for every request except sign-in) or `empty` (every list in an answer is `[]`, including a list inside an object). It starts from `mock/data/`, keeps changes in memory, and prints one line per request: method, path, status. Tokens look like `token-<user id>` and must still work after the mock restarts.

## Semantic and responsive rules (from PA#2, still apply)

- Usable at 360, 768 and 1280 px with no horizontal scroll and nothing cut off. Mobile first; breakpoints `min-width: 768px` and `min-width: 1280px`.
- Landmarks on every screen: `header`, `nav`, `main`, `footer`. One `<h1>` per screen, no skipped heading level.
- Actions are `<button>`, moving is `<a href>` (`<Link>`). No `<div>` or `<span>` acting as a button or a link.
- Buttons and standalone links at least 44 px tall at 360 px. Body text 16 px or larger, contrast 4.5:1.
- Spacing only from the `--space-*` scale, colours only from the tokens. No `!important`, no fixed widths, no `overflow-x: hidden`.
- A clash or a status is said in words, never by colour or hatching alone.
- No photos of real people: illustrations or initials only. Sample photos are local SVG files in `client/public/samples/`, named by the API's answers.
- Everything must work with no network: no CDN, no web font, no external image.

## Content rules (one story on every screen)

- Customer Linh, Admin Thảo, make-up artist Mai, photographer Tuấn, Phòng B.
- Linh asks for a graduation shoot with make-up on Saturday 24/10/2026 at 09:00. Mai is busy 08:00-12:00, so the studio proposes make-up 13:00-14:00 with Mai and the shoot 14:00-16:00 with Tuấn in Phòng B. Linh agrees in chat. Admin Thảo creates booking `GS-1024`, package Gói Tốt nghiệp Premium (2 giờ, 30 ảnh chỉnh), shoot type Tốt nghiệp cá nhân.
- Price 1.800.000đ, deposit 30% 540.000đ, remainder 70% 1.260.000đ. Services: Kỷ yếu lớp (từ 350.000đ/người), Tốt nghiệp (từ 1.800.000đ), Chân dung/CV (từ 690.000đ).
- Status names, exactly. Conversations: `Chưa trả lời`, `Đang tư vấn`, `Đã chốt lịch`, `Hoàn thành`. Bookings: `Chờ cọc 30%`, `Đã đặt lịch`, `Hoàn thành`, `Đã hủy` (cancelled by the admin, decision D7 in `FRONTEND.md`).
- Button and link names the marker looks for, exactly: `Tạo booking`, `Thanh toán cọc 30%`, `Nhận ảnh`.
- The slot is held only after the deposit succeeds and the resources are re-checked. Never say the studio holds the slot at the "agree" step.
- Screen text is Vietnamese. Documentation files are English.

## Fix these (PA#3 reading of the brief's list)

- No demo controls. Changing role is signing out and signing in as someone else, never a link.
- No action that leads nowhere. A disabled button is allowed only where the flow itself disables it (`Tạo booking` before the customer agrees), with the reason on screen.
- A screen shows the current state from the API, and every route opened directly after sign-in shows it.
- Also still forbidden: photos of real people, a chat box covering the page at 360 px, a form or calendar label cut off, the early promise to hold the slot, wrong status names, things that lead nowhere, a second story.

## Never

- Data written into a component, or an array/file of the app's own standing in for the API.
- An endpoint that is not in `docs/api/`.
- `http://localhost:3001/...` or any absolute URL in the client.
- Role read from the URL or a checkbox.
- `<a href="#">`, a missing route, navigation through `onClick` + `window.location`.
- Changing `docs/api/`, `mock/` or `tools/` to make the code pass.
- A dependency nobody asked for. A second CSS source from outside.
- Secrets or real personal data in prompts or files.

## Definition of done (run before every commit)

1. `node mock/server.mjs` in one terminal; `node tools/contract-check.mjs --base http://localhost:3001` on a freshly started mock: no FAIL.
2. In `client/`: `npm run build` succeeds; `npx vite preview` serves the build.
3. Sign in as each demo account (`FRONTEND.md`) and open every route of the *Routes* table directly, at 360, 768 and 1280 px.
4. Restart the mock with `MOCK_MODE=slow`, `error` and `empty`, and open the data screens: loading, error + Retry, empty message. Back in `normal`, Retry loads the data.
5. The two Console lines of PA#2 print `false` and `[]` at each width; the W3C checker has 0 errors on the rendered HTML.
6. `git diff -- docs/api mock` shows only what was asked for, and each change has its line in `## Changes`.

## Workflow

- One slice per request. Commit before every request to the assistant, so each of its changes is its own diff.
- Commit order: contract, then mock, then front-end code; at least one commit per step or group of steps; each message says what changed.
- Add an `AI-LOG.md` entry under `## PA#3` for every slice, including what the assistant got wrong and which check caught it.
- Send only the files that changed, and say where each one goes in the repository.

## PA#4: the Express server (`server/`)

Everything above still holds for `client/`. This section is the rules for `server/`.

**Stack.** Node 22, Express 5 (ES modules), PostgreSQL through `pg` (plain parameterised queries, no ORM), `bcryptjs`, `jsonwebtoken`, `multer`, `nodemailer`, `node:test` for tests. Database: PostgreSQL, found only through `DATABASE_URL`. Variables: exactly those in `server/.env.example`. **No package with an install script may be added** (the marker runs `npm ci --ignore-scripts`): no native `bcrypt`, `sharp`, `better-sqlite3`, no ORM that downloads an engine. A new dependency needs the team's yes first.

**Constraints the assistant must follow.**
- Implement `docs/api/` exactly: every endpoint, status code and field name of its examples, with `400` and a message per field on bad input, `404` for a missing id or path, one error shape, no stack trace in any answer.
- Rules R1-R9 and flaws S1-S5 of the PA#4 rubric are enforced **by the server**, for a request sent straight to the API. Hiding a button is not enforcing a rule.
- The role comes from the verified token, never from the body. The price, deposit and remainder come from the package, never from the request.

**Order of work for every rule (never reversed).**
1. Change `docs/api/` first if the behaviour changes, with a line in that file's `## Changes`. Commit.
2. Write the test, named with the rule id (`R3 deposit amount comes from the package`), sending real HTTP requests. Run it, see it fail for the right reason. Commit.
3. Only then write the code. Run the tests. Commit.
4. After every assistant request read `git diff -- server/test docs/api server/src/db`. A change there that was not asked for is rejected.

**Never.**
- Change a test, the contract or the seed to make something pass. Stop and say so instead.
- `.skip`, `.only`, `todo` in a test; a test that passes only because its assertion was weakened.
- Commit `.env`, `marking.env`, a connection string with a password, a JWT key, a gateway secret. No fallback like `process.env.JWT_SECRET || 'secret'`: without `JWT_SECRET` the server stops with a message.
- `cors()` with no options, or `Access-Control-Allow-Origin: *`, or echoing the request's origin.
- A query built from strings (template literal or `+`). Request data goes in parameters; a sort or filter field name is checked against a list.
- `jwt.decode` where `jwt.verify` is needed; accepting `alg: none`; a password stored as text.
- Trusting the type, name or declared content type of an upload. Check the first bytes and the size; store under a name the server makes up, inside `UPLOAD_DIR`; serve with an image content type.
- Trusting a payment result that is not signed (`status=success` in a URL).
- A stack trace, SQL text or a file path in an answer.

**Done is checked like this.** In `server/`: `npm ci --ignore-scripts`; `npm run seed` on an empty database and again on a seeded one gives the same state; `npm start` answers within 30 s; `npm test` passes offline within 5 minutes; every example of `docs/api/` and every check of `BACKEND.md` is sent to a freshly seeded server (`node tools/contract-check.mjs --base http://localhost:3001`); the server started without `JWT_SECRET` stops with a message; `git diff -- server/test` shows only tests that were asked for.
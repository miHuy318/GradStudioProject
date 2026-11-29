# brief.md: what was given to the assistant (PA#3)

Prompts are pasted in the order they were sent. This file replaces the PA#2 one, which stays in the git history.

---

## Prompt 1: first request (2026-11-30)

The following assignment is continue from last time. We will also append our AI_LOG too but replace the assessment report later. Read and give me summary also plan each part to each slice

(Attached: the PA#3 rubric, the contract-check README and script. The GradStudio final project brief and the PA#2 files are the same as last time.)

---

## Prompt 2: answers to the plan's questions (2026-11-30)

1. There is discussion but look for the details is going to be definitely tiresome so we must record our own.
2. No just let TBD, remind me of any TBD part before finishing.
3. Okay look fine to me.

If you create new file please cite it location too. We also will updating AI_LOG.md for every slice.

---

## Prompt 3: the standing brief for every slice (written in Slice 0, given with every later request)

I am building the PA#3 React front end for the CSC13008 GradStudio project. Read `CLAUDE.md` first: it is the rules file. The attached PA#3 rubric and the GradStudio final project brief are the source of truth, and `FRONTEND.md` holds the demo accounts, the routes and our decisions.

### Goal

A React app (Vite, in `client/`) for the whole main flow, steps G1-G11, for four roles (customer, admin, staff, superadmin), with sign-in. Every piece of data comes from an API. The API is written down first.

| Step | Who | What must work |
|---|---|---|
| G1 | Visitor | Home and catalogue: services, packages, prices, extras, sample photos, reviews. No sign-in. |
| G2 | Everyone | Sign in with a demo account, land on the home of that role, sign out. |
| G3 | Customer | Chat with the studio, or send a booking request (shoot type, preferred date and time, extras). What was sent appears in the conversation. |
| G4 | Admin | Conversation list with statuses (Chưa trả lời, Đang tư vấn, Đã chốt lịch, Hoàn thành); open one and reply. |
| G5 | Admin | Clash check for a time, the people and the room: clash or not, why in words (Mai is busy 08:00-12:00, so 09:00 clashes), which time is free instead. Propose a time in the chat. |
| G6 | Customer, then Admin | The customer agrees or declines in the chat. Until the customer agrees, `Tạo booking` is disabled and the screen says why. After agreement the Admin creates the booking, linked to the conversation, status Chờ cọc 30%. |
| G7 | Customer | Lịch chụp của tôi: bookings and statuses; package, agreed times, price, 30% deposit, remainder. Pay the deposit through the test gateway: success gives Đã đặt lịch; failure keeps Chờ cọc 30% with a message. Reminders are listed in the account with their e-mail status. |
| G8 | Staff | Assigned work: when, where, what to do. Update the status of a job; add preview photos to the booking. |
| G9 | Customer | The booking's gallery: choose photos (no more than the package allows, 30), pay the remaining 70%; once the final file link is there, press `Nhận ảnh`; the booking becomes Hoàn thành. |
| G10 | Admin | Bookings with payment status; change or cancel a booking with the clash check at the new time; add the final file link. |
| G11 | Superadmin | Admin accounts (list, create) and system settings: opening hours and how long before a shoot reminders go out. |

### Constraints you must respect

- Follow `docs/api/`. Call only the endpoints that are in it. When one is missing, stop and say so: do not invent it and do not change the mock or the contract to fit your code.
- Do not edit `docs/api/` or `mock/` unless I ask. I read `git diff -- docs/api mock` after every request.
- Relative `/api` paths only, never `http://localhost:3001`. The dev server and `vite preview` forward `/api` to the mock.
- No data written into components: packages, conversations, bookings, staff and photos come from the API.
- Every screen that loads data shows loading, an error with a Retry button, and an empty message. One request per thing it loads.
- Stack: React, Vite, React Router (`BrowserRouter`), plain CSS with the PA#2 tokens. No form library, no data library, no CSS framework. No new dependency without asking.
- Auth in one context read through a hook; the token also kept so a reload works; every request after sign-in carries `Authorization: Bearer`; role from the API's user, never from the URL.
- Forms: visible label on every input, validation from the contract, one message per field tied to the field, API 400 messages on the matching fields, typed values kept, no double submit, upload type and size checked before sending.
- Semantic and responsive rules of PA#2: 360, 768 and 1280 px without horizontal scroll, landmarks, one `<h1>`, buttons for actions, links for moving, 44 px tap targets.
- The brief's Fix these list, read for PA#3: no demo controls, no dead actions, every route shows its state when opened directly, no photos of real people, no early promise to hold the slot, exact status names, one story on every screen.
- Mock built with Node built-ins only, four modes (`normal`, `slow`, `error`, `empty`), tokens like `token-<user id>`.

### How done is checked

- The steps G1-G11 with the demo accounts, in the order of the flow, using the app's own links and buttons.
- The mock restarted in `slow`, `error` and `empty`: loading, error with Retry, empty message on every data screen.
- Every route of the *Routes* table opened directly after sign-in, at 360, 768 and 1280 px.
- `node tools/contract-check.mjs` on a freshly started mock: no FAIL.
- `npm run build` and `npx vite preview`; the W3C checker on the rendered HTML.

### How we work

- Order: contract, then mock, then screens. Each committed before the next.
- One slice per request. I commit before each request, and I add an `AI-LOG.md` entry for each slice.
- When you create a file, say where it goes in the repository.
# Self-assessment: PA#3 React front end

Submitted by: 24120321 — Bùi Ngọc Minh Huy
Total I claim: 81 / 100

| Criterion | Max | I claim | Evidence |
|---|---|---|---|
| 1. The whole main flow, in React | 25 | 19 | Every step G1–G11 has a screen; routes are in the Routes table of `FRONTEND.md`; `Tạo booking`, `Thanh toán cọc 30%` and `Nhận ảnh` are in `pages/AdminConversation.jsx`, `pages/BookingDetail.jsx`, `pages/Gallery.jsx`; no demo controls. Not walked end to end in one go. |
| 2. Routing, sign-in and shared state | 10 | 8 | `App.jsx`, `auth/AuthContext.jsx`, `auth/Protected.jsx`: one context, token in `localStorage` restored by `/api/auth/me`, redirect to `/login` and back, no-permission screen, `NotFound.jsx`. Not every route opened directly at each role. |
| 3. Data from the API: loading, errors, empty lists | 10 | 8 | One `components/DataState.jsx` (loading, `Thử lại`, empty message) and `hooks/useApi.js` on every data screen. `slow`, `error`, `empty` modes not run when testing and only by proxy. |
| 4. Forms | 10 | 9 | `hooks/useForm.js`, `components/Field.jsx`: labels, one message per field with `aria-describedby`, 400 messages on fields, values kept, no double submit, upload checks type and size (`pages/StaffJob.jsx`). |
| 5. The contract and the mock | 15 | 13 | `docs/api/` (36 endpoints, examples, `## Changes` lines); `tools/contract-check.mjs` gave 92/92 on a fresh mock; `mock/server.mjs` Node built-ins only, four modes.|
| 6. Responsive, semantic, valid | 5 | 3 | Landmarks in `components/Layout.jsx`, one `h1` per screen, tokens in `styles.css`; main screens checked at 360, 768, 1280. W3C check and the Console lines not run. |
| 7. The brief and the rules file | 10 | 8 | `brief.md`, `CLAUDE.md` updated for React and the contract. `FRONTEND.md` section 7 not rewritten. |
| 8. AI-LOG.md | 10 | 8 | One entry per slice under `## PA#3` with `Changed` and `Rejected` (e.g. 17 checker FAIL from example order in `03-chat.md`). |
| 9. Commit history | 5 | 5 | Commits every slice working |

## What we did not manage

- Refunds on cancel (D7); uploaded previews show a stand-in SVG (D8); payment is a test page only.
- The chat does not refresh by itself.
- Unused `Placeholder.jsx` left in `client/src/pages/`.

## What I would do differently

- Due to low time and busy schedule, much of the testing was heavily simplified. If there more time then propert testing and change in UI/UX. (Or just run out of token in general)
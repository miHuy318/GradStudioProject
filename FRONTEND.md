# FRONTEND.md: GradStudio (CSC13008) — React front end, now on the real Express API

## 1. Team

| Full name | Student ID |
|---|---|
| Bùi Ngọc Minh Huy | 24120321 |

## 2. How to run it

Needs Node 22 (Node 18 or newer runs the client alone). From the repository root.

### On the real server (PA#4)

```sh
# terminal 1: the Express server (see BACKEND.md for .env, database and seed)
cd server
npm ci --ignore-scripts
npm run seed
npm start                   # port 3001

# terminal 2: the client
cd client
npm ci --ignore-scripts
npm run dev                 # development server, forwards /api to port 3001
npm run build               # builds client/dist
npx vite preview            # serves the build on port 4173, forwards /api to port 3001
```

The payment page of the gateway sends the customer back to the client. For that to
work in the preview, `server/.env` needs
`VNP_RETURN_URL=http://localhost:4173/thanh-toan/ket-qua` (this is the value in
`.env.example`). The gateway settings themselves come from `.env`; see BACKEND.md.

`client/dist` is committed. It is rebuilt as the last step before the zip, and
`bash tools/check-dist.sh` (from the repository root) confirms that it matches `client/src`.

### On the PA#3 mock (still available)

```sh
node mock/server.mjs                    # port 3001, Node built-ins only
MOCK_MODE=slow node mock/server.mjs     # answers after 2 s
MOCK_MODE=error node mock/server.mjs    # 500 for every request except sign-in
MOCK_MODE=empty node mock/server.mjs    # every list in an answer is []
# Windows PowerShell:  $env:MOCK_MODE="slow"; node mock/server.mjs
```

The mock has no payment gateway, so the payment steps (G7, G9) need the real server.

Contract check (on a freshly started server or mock):

```sh
node tools/contract-check.mjs --base http://localhost:3001
```

## 3. Demo accounts

| Name in examples | Role | E-mail | Password |
|---|---|---|---|
| linh | customer | linh@gradstudio.test | linh-demo |
| thao | admin | thao@gradstudio.test | thao-demo |
| mai | staff (make-up) | mai@gradstudio.test | mai-demo |
| tuan | staff (photographer) | tuan@gradstudio.test | tuan-demo |
| superadmin | superadmin | superadmin@gradstudio.test | superadmin-demo |

## 4. Routes

Every route opens directly (signed in) and after a reload. Router: React Router, `BrowserRouter`. Ids are the ones the seed starts with. The *Endpoints* column lists what the screen calls (all in `docs/api/`). A booking made during the flow, `GS-1024`, does not exist when the server starts; the routes below use the ids the seed starts with.

| Path | Role | Steps | Endpoints | Notes |
|---|---|---|---|---|
| `/` | everyone, no sign-in | G1 | `GET /api/services`, `/api/packages`, `/api/extras`, `/api/photos`, `/api/reviews` | Studio home and catalogue: services, packages and prices, extras, sample photos, reviews |
| `/login` | everyone | G2 | `POST /api/auth/login`, `GET /api/auth/me` | Sign-in; after sign-in goes back to the page asked for, otherwise to the role's home. After a 401 (token expired or invalid) it says the session ended and asks to sign in again |
| `/chat` | customer | G3, G6 | `GET /api/conversations`, `POST /api/conversations`, `GET /api/conversations/:id`, `POST /api/conversations/:id/messages`, `POST /api/conversations/:id/agreement`, `GET /api/services`, `GET /api/extras` | Chat with the studio, and the booking request (shoot type, preferred date and time, extras); the customer agrees or declines a proposed time here (G6) |
| `/my-bookings` | customer | G2, G7 | `GET /api/bookings` | Customer home, *Lịch chụp của tôi*: bookings and statuses |
| `/my-bookings/GS-1023` | customer | G6, G7 | `GET /api/bookings/:id`, `POST /api/bookings/:id/payments` | One booking: package, agreed times, price, 30% deposit, remainder. `Thanh toán cọc 30%` shows on a booking that is `Chờ cọc 30%` (such as `GS-1024`, made in the flow) and goes to the gateway page; `GS-1023` already has its deposit paid |
| `/my-bookings/GS-1023/gallery` | customer | G9 | `GET /api/bookings/:id`, `GET /api/bookings/:id/photos`, `GET /api/bookings/:id/previews/:photoId/file`, `PUT /api/bookings/:id/selection`, `POST /api/bookings/:id/payments`, `POST /api/bookings/:id/receive` | Booking gallery: choose photos (no more than the package allows), pay the remaining 70% at the gateway, `Nhận ảnh`. Uploaded previews are private files, so the screen fetches them with the token and shows them from a blob |
| `/thanh-toan/ket-qua` | customer | G7, G9 | `POST /api/payments/result` | Where the gateway sends the customer back. The screen posts the returned query once, then shows paid, or failed with a retry that starts a new payment. The server checks the signature; the screen never decides. Opened without a query it shows a message, not a blank screen |
| `/account` | customer | G7 | `GET /api/reminders` | The customer's reminders, each with when it goes out, its channels and its e-mail status |
| `/admin` | admin | G4 | `GET /api/conversations` | Admin home: conversation list with statuses |
| `/admin/conversations/c-1001` | admin | G4, G5, G6 | `GET /api/conversations/:id`, `POST /api/conversations/:id/messages`, `GET /api/resources`, `POST /api/schedule/check`, `POST /api/conversations/:id/proposals`, `GET /api/packages`, `GET /api/services`, `POST /api/bookings` | One conversation: reply, clash check, propose a time, `Tạo booking` (disabled until the customer agrees, with the reason on screen) |
| `/admin/bookings` | admin | G10 | `GET /api/bookings` | Bookings with payment status |
| `/admin/bookings/GS-1023` | admin | G10 | `GET /api/bookings/:id`, `GET /api/resources`, `POST /api/schedule/check`, `PATCH /api/bookings/:id`, `POST /api/bookings/:id/cancel`, `PUT /api/bookings/:id/final-link` | Change or cancel a booking with the clash check at the new time; add the final file link |
| `/staff` | staff | G8 | `GET /api/jobs` | Staff home: assigned work, when and where |
| `/staff/jobs/j-2001` | staff (Tuấn) | G8 | `GET /api/jobs/:id`, `PATCH /api/jobs/:id`, `GET /api/bookings/:id/photos`, `GET /api/bookings/:id/previews/:photoId/file`, `POST /api/bookings/:id/previews` | One job: update its status, add preview photos (the uploaded ones are shown through the token fetch) |
| `/superadmin` | superadmin | G11 | `GET /api/admins`, `POST /api/admins` | Admin accounts: list, create |
| `/superadmin/settings` | superadmin | G11 | `GET /api/settings`, `PUT /api/settings` | System settings: opening hours, how long before a shoot reminders go out |
| `*` | everyone | n/a | none | Not-found screen. A route of another role shows a "no permission" screen at the same address. |

## 5. Product owner decisions

We did not rely on any post in the course group. Where the brief leaves room, these are our own decisions:

| # | Question | Our decision |
|---|---|---|
| D1 | What does the customer see when the deposit payment fails? | The booking stays `Chờ cọc 30%`, the screen says the payment did not go through and the slot is not held yet, and a retry button starts a new payment and goes to the gateway page again. |
| D2 | What happens when the customer declines the proposed time? | The conversation goes back to `Đang tư vấn`, `Tạo booking` stays disabled, and the admin proposes another time. |
| D3 | What does the clash check take and answer? | It takes a date, a time, the people and the room, and answers whether there is a clash, why in words, and which time is free instead. |
| D4 | How many photos can the customer choose? | No more than the package allows (30 for Gói Tốt nghiệp Premium); the limit comes from the API. |
| D5 | Which preview files can staff upload? | JPEG or PNG, at most 2 MB each (previews are low resolution). The form checks them before sending and the server checks again (size and the first bytes of the file). |
| D6 | When do reminders go out, and who changes it? | 24 hours before the earliest milestone by default; the superadmin changes it in the system settings, next to the opening hours (08:00 to 18:00 by default). |
| D7 | Can a booking be cancelled, and what happens? | The admin can cancel a booking that is `Chờ cọc 30%` or `Đã đặt lịch`. It becomes `Đã hủy` (a status we added to the brief's three), its time is free again and its jobs disappear. No refund is modelled. |
| D8 | What does the server do with an uploaded preview? | It stores the file in the upload folder under a new name and serves it only to the people of that booking. The screens show it by fetching it with the token. |
| D9 | When does the customer see the final photo link? | Only after the remaining 70% is paid. `Nhận ảnh` needs the remaining paid, the final link added by the admin and at least one photo chosen; it makes the booking `Hoàn thành`. When something is missing, the screen shows what the server says is missing. |
| D10 | What does a proposal hold? | Nothing. Only a booking holds a time, and only after the deposit succeeds and the schedule is checked again. If the time has become busy meanwhile, the payment fails with a clash message. |
| D11 | Do the opening hours matter? | Yes: the clash check refuses slots outside them (08:00 to 18:00 by default, changed by the superadmin). |
| D12 | Who may do what with jobs? | Staff see and update only their own jobs, one step forward at a time (`Chưa bắt đầu`, `Đang thực hiện`, `Hoàn thành`). The admin reads all jobs and cannot change them. |
| D13 | What does the customer's screen decide about a payment? | Nothing. The gateway's answer goes to the server, which checks its signature; the screen shows what the server answers. |

## 6. Libraries

| Library | Why |
|---|---|
| `react`, `react-dom` | The app. |
| `react-router-dom` | Routing (`BrowserRouter`, guards, links). |
| `vite`, `@vitejs/plugin-react` | Build and development server, with the `/api` proxy. |
| Plain CSS (tokens from the PA#2 `style.css`) | The look is already ours; no framework to bundle. |
| No form library | Few forms with the same rules; a small own helper keeps one message per field. |
| No data-fetching library | A small own `useApi` hook gives loading, error, empty and Retry in one place. |

## 7. Not done

- The built `client/dist` was walked in a browser on the real server: sign-in, the payment return screen (success, failure, forged result), the gallery and `Nhận ảnh`, staff upload and the private preview, the expired-session message, and every role's screens at 360 px. In that walk the chat messages, the proposal and the booking creation were prepared through the API, not typed into the forms.
- The gateway's own payment page was not used; the return was produced with the local signer (`server/scripts/vnpay-sign.mjs`).
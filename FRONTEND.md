# FRONTEND.md: GradStudio PA#3 (CSC13008)

## 1. Team

| Full name | Student ID |
|---|---|
| Bùi Ngọc Minh Huy | 24120321 |

## 2. How to run it

Needs Node 18 or newer. From the repository root:

```sh
# terminal 1: the mock (Node built-ins only, no npm install). Port 3001, or set PORT.
node mock/server.mjs

# terminal 2: the client
cd client
npm ci
npm run dev                 # development server, forwards /api to the mock
npm run build               # builds client/dist
npx vite preview            # serves the build, forwards /api to the mock
```

Mock modes (restart the mock to change mode, then press Retry in the app):

```sh
MOCK_MODE=slow node mock/server.mjs     # answers after 2 s
MOCK_MODE=error node mock/server.mjs    # 500 for every request except sign-in
MOCK_MODE=empty node mock/server.mjs    # every list in an answer is []
# Windows PowerShell:  $env:MOCK_MODE="slow"; node mock/server.mjs
```

Contract check (on a freshly started mock):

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

Every route opens directly (signed in) and after a reload. Router: React Router, `BrowserRouter`. Ids are the ones the mock starts with. The *Endpoints* column lists what the screen calls (all in `docs/api/`). A booking made during the flow, `GS-1024`, does not exist when the mock starts; the routes below use the ids the mock starts with.

| Path | Role | Steps | Endpoints | Notes |
|---|---|---|---|---|
| `/` | everyone, no sign-in | G1 | `GET /api/services`, `/api/packages`, `/api/extras`, `/api/photos`, `/api/reviews` | Studio home and catalogue: services, packages and prices, extras, sample photos, reviews |
| `/login` | everyone | G2 | `POST /api/auth/login`, `GET /api/auth/me` | Sign-in; after sign-in goes back to the page asked for, otherwise to the role's home |
| `/chat` | customer | G3, G6 | `GET /api/conversations`, `POST /api/conversations`, `GET /api/conversations/:id`, `POST /api/conversations/:id/messages`, `POST /api/conversations/:id/agreement`, `GET /api/services`, `GET /api/extras` | Chat with the studio, and the booking request (shoot type, preferred date and time, extras); the customer agrees or declines a proposed time here (G6) |
| `/my-bookings` | customer | G2, G7 | `GET /api/bookings` | Customer home, *Lịch chụp của tôi*: bookings and statuses |
| `/my-bookings/GS-1023` | customer | G6, G7 | `GET /api/bookings/:id`, `POST /api/bookings/:id/payments` | One booking: package, agreed times, price, 30% deposit, remainder. `Thanh toán cọc 30%` shows on a booking that is `Chờ cọc 30%` (such as `GS-1024`, made in the flow); `GS-1023` already has its deposit paid |
| `/my-bookings/GS-1023/gallery` | customer | G9 | `GET /api/bookings/:id`, `GET /api/bookings/:id/photos`, `PUT /api/bookings/:id/selection`, `POST /api/bookings/:id/payments`, `POST /api/bookings/:id/receive` | Booking gallery: choose photos (no more than the package allows), pay the remaining 70%, `Nhận ảnh` |
| `/pay/:paymentId` | customer | G7, G9 | `GET /api/payments/:id`, `POST /api/payments/:id/result` | Test payment page, labelled as a test payment, offers a successful and a failed payment. Exists only after G7 (a payment must have been created); opened before that it shows a message, not a blank screen. `after G7` |
| `/account` | customer | G7 | `GET /api/reminders` | The customer's reminders, each with when it goes out, its channels and its e-mail status |
| `/admin` | admin | G4 | `GET /api/conversations` | Admin home: conversation list with statuses |
| `/admin/conversations/c-1001` | admin | G4, G5, G6 | `GET /api/conversations/:id`, `POST /api/conversations/:id/messages`, `GET /api/resources`, `POST /api/schedule/check`, `POST /api/conversations/:id/proposals`, `GET /api/packages`, `GET /api/services`, `POST /api/bookings` | One conversation: reply, clash check, propose a time, `Tạo booking` (disabled until the customer agrees, with the reason on screen) |
| `/admin/bookings` | admin | G10 | `GET /api/bookings` | Bookings with payment status |
| `/admin/bookings/GS-1023` | admin | G10 | `GET /api/bookings/:id`, `GET /api/resources`, `POST /api/schedule/check`, `PATCH /api/bookings/:id`, `POST /api/bookings/:id/cancel`, `PUT /api/bookings/:id/final-link` | Change or cancel a booking with the clash check at the new time; add the final file link |
| `/staff` | staff | G8 | `GET /api/jobs` | Staff home: assigned work, when and where |
| `/staff/jobs/j-2001` | staff (Tuấn) | G8 | `GET /api/jobs/:id`, `PATCH /api/jobs/:id`, `GET /api/bookings/:id/photos`, `POST /api/bookings/:id/previews` | One job: update its status, add preview photos |
| `/superadmin` | superadmin | G11 | `GET /api/admins`, `POST /api/admins` | Admin accounts: list, create |
| `/superadmin/settings` | superadmin | G11 | `GET /api/settings`, `PUT /api/settings` | System settings: opening hours, how long before a shoot reminders go out |
| `*` | everyone | n/a | none | Not-found screen. A route of another role shows a "no permission" screen at the same address. |

## 5. Product owner decisions

We did not rely on any post in the course group. Where the brief leaves room, these are our own decisions:

| # | Question | Our decision |
|---|---|---|
| D1 | What does the customer see when the deposit payment fails? | The booking stays `Chờ cọc 30%`, the screen says the payment did not go through and the slot is not held yet, and a retry button leads back to the test payment page. |
| D2 | What happens when the customer declines the proposed time? | The conversation goes back to `Đang tư vấn`, `Tạo booking` stays disabled, and the admin proposes another time. |
| D3 | What does the clash check take and answer? | It takes a date, a time, the people and the room, and answers whether there is a clash, why in words, and which time is free instead. |
| D4 | How many photos can the customer choose? | No more than the package allows (30 for Gói Tốt nghiệp Premium); the limit comes from the API. |
| D5 | Which preview files can staff upload? | JPEG or PNG, at most 2 MB each (previews are low resolution). The contract states the limits and the form checks them before sending. |
| D6 | When do reminders go out, and who changes it? | 24 hours before the earliest milestone by default; the superadmin changes it in the system settings, next to the opening hours (08:00 to 18:00 by default). |
| D7 | Can a booking be cancelled, and what happens? | The admin can cancel a booking that is `Chờ cọc 30%` or `Đã đặt lịch`. It becomes `Đã hủy` (a status we added to the brief's three), its time is free again and its jobs disappear. No refund is modelled. |
| D8 | What does the server do with an uploaded preview? | The prototype keeps the file's name, type and size, and shows a stand-in picture from `/samples/`. Real storage is for PA#4. |
| D9 | When does the customer see the final photo link? | Only after the remaining 70% is paid. `Nhận ảnh` needs the remaining paid, the final link added by the admin and at least one photo chosen; it makes the booking `Hoàn thành`. |
| D10 | What does a proposal hold? | Nothing. Only a booking holds a time, and only after the deposit succeeds and the schedule is checked again. If the time has become busy meanwhile, the payment fails with a clash message. |
| D11 | Do the opening hours matter? | Yes: the clash check refuses slots outside them (08:00 to 18:00 by default, changed by the superadmin). |
| D12 | Who may do what with jobs? | Staff see and update only their own jobs, one step forward at a time (`Chưa bắt đầu`, `Đang thực hiện`, `Hoàn thành`). The admin reads all jobs and cannot change them. |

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

Nothing is built yet. This list is updated when the app is finished.
# FRONTEND.md: GradStudio PA#3 (CSC13008)

## 1. Team

| Full name | Student ID |
|---|---|
| TBD | TBD |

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

Every route opens directly (signed in) and after a reload. Router: React Router, `BrowserRouter`. Ids are the ones the mock starts with. The *Endpoints* column is filled in when the contract is written (Slice 2).

| Path | Role | Steps | Endpoints | Notes |
|---|---|---|---|---|
| `/` | everyone, no sign-in | G1 | TBD (Slice 2) | Studio home and catalogue: services, packages and prices, extras, sample photos, reviews |
| `/login` | everyone | G2 | TBD (Slice 2) | Sign-in; after sign-in goes back to the page asked for, otherwise to the role's home |
| `/chat` | customer | G3 | TBD (Slice 2) | Chat with the studio, and the booking request (shoot type, preferred date and time, extras); the customer agrees or declines a proposed time here (G6) |
| `/my-bookings` | customer | G2, G7 | TBD (Slice 2) | Customer home, *Lịch chụp của tôi*: bookings and statuses |
| `/my-bookings/GS-1023` | customer | G6, G7 | TBD (Slice 2) | One booking: package, agreed times, price, 30% deposit, remainder; `Thanh toán cọc 30%` |
| `/my-bookings/GS-1023/gallery` | customer | G9 | TBD (Slice 2) | Booking gallery: choose photos (no more than the package allows), pay the remaining 70%, `Nhận ảnh` |
| `/pay/:paymentId` | customer | G7, G9 | TBD (Slice 2) | Test payment page, labelled as a test payment, offers a successful and a failed payment. Exists only after G7 (a payment must have been created); opened before that it shows a message, not a blank screen. `after G7` |
| `/account` | customer | G7 | TBD (Slice 2) | The customer's reminders, each with when it goes out, its channels and its e-mail status |
| `/admin` | admin | G4 | TBD (Slice 2) | Admin home: conversation list with statuses |
| `/admin/conversations/:id` | admin | G4, G5, G6 | TBD (Slice 2) | One conversation: reply, clash check, propose a time, `Tạo booking` (disabled until the customer agrees, with the reason on screen) |
| `/admin/bookings` | admin | G10 | TBD (Slice 2) | Bookings with payment status |
| `/admin/bookings/GS-1023` | admin | G10 | TBD (Slice 2) | Change or cancel a booking with the clash check at the new time; add the final file link |
| `/staff` | staff | G8 | TBD (Slice 2) | Staff home: assigned work, when and where |
| `/staff/jobs/:id` | staff | G8 | TBD (Slice 2) | One job: update its status, add preview photos |
| `/superadmin` | superadmin | G11 | TBD (Slice 2) | Admin accounts: list, create |
| `/superadmin/settings` | superadmin | G11 | TBD (Slice 2) | System settings: opening hours, how long before a shoot reminders go out |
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

More decisions are added here as the contract is written.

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
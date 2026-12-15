# BACKEND.md: GradStudio API (PA#4)

Sections follow the PA#4 rubric. Sections 5 and 9 grow with each slice (one row per rule and flaw, once its test and code exist). Anything that does not work yet is listed in section 10.

## 1. Team

| Name | Student ID |
|---|---|
| Bùi Ngọc Minh Huy | 24120321 |

## 2. How to run it
 
- Database: PostgreSQL (developed on 16, marked on 17), reached only through `DATABASE_URL`. For local work: `docker compose -f server/docker-compose.dev.yml up -d` gives PostgreSQL and a mail catcher (Mailpit, web page on port 8025).
- In `server/`:
 
```sh
npm ci --ignore-scripts
cp .env.example .env     # then fill in the variables below
npm run seed             # creates the tables and loads the starting data (same state every time)
npm start                # listens on PORT
npm test                 # offline, against the empty database in DATABASE_URL
```
 
| Variable | What it is |
|---|---|
| `PORT` | port the API listens on (3001) |
| `DATABASE_URL` | PostgreSQL connection string; the only way the server finds the database |
| `JWT_SECRET` | key that signs sign-in tokens; the server stops with a message when it is missing |
| `CORS_ORIGIN` | origin allowed to call from a browser; empty means none |
| `UPLOAD_DIR` | folder for uploaded preview photos |
| `APP_NOW` | "today" for the brief's story, for example `2026-10-23T14:00` |
| `VNP_TMN_CODE` | VNPay sandbox terminal code |
| `VNP_HASH_SECRET` | VNPay sandbox hash secret |
| `VNP_URL` | VNPay sandbox payment page |
| `VNP_RETURN_URL` | where the gateway sends the browser back (`http://localhost:4173/thanh-toan/ket-qua` when marked) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | mail server for reminders |
| `MAIL_FROM` | sender of reminder e-mails |
| `REMINDER_INTERVAL_SECONDS` | how often the in-server scheduler looks for due reminders |
 
## 3. Demo accounts
 
| Name in examples | Role | E-mail | Password |
|---|---|---|---|
| linh | customer | linh@gradstudio.test | linh-demo |
| customer2 | customer (has conversation c-1002) | khoa@gradstudio.test | khoa-demo |
| thao | admin | thao@gradstudio.test | thao-demo |
| mai | staff (make-up) | mai@gradstudio.test | mai-demo |
| tuan | staff (photographer of GS-1024) | tuan@gradstudio.test | tuan-demo |
| staff3 | staff (not assigned to GS-1024) | phuong@gradstudio.test | phuong-demo |
| superadmin | superadmin | superadmin@gradstudio.test | superadmin-demo |
 
## 4. Data model
 
Defined in `server/src/db/schema.sql`; `npm run seed` drops and recreates every table, then inserts the starting data from `server/src/db/data/`, so it gives the same state on an empty and on a seeded database.
 
| Table | Holds |
|---|---|
| `users` | everyone who signs in or books: role, e-mail, bcrypt hash, staff skill |
| `services`, `packages`, `extras`, `sample_photos`, `reviews`, `rooms` | the catalogue |
| `settings`, `busy_blocks` | opening hours, reminder lead time; times when a person or room is not free |
| `conversations`, `messages` | the chat and its proposals (`proposals` is JSON) |
| `bookings`, `jobs`, `reminders` | bookings with their slots, selection and previews (JSON), the staff jobs, the reminders |
 
Prices are whole dong in `integer` columns. Dates and times are `YYYY-MM-DD` and `HH:MM` text, as in the contract.
 
## 5. Rules and checks
 
| Id | Where the server enforces it | Test that proves it | Requests that show it |
|---|---|---|---|
| R1 | `server/src/schedule.js` (`checkSchedule`), used by `POST /api/schedule/check` and again inside `POST /api/conversations/:id/proposals` | `server/test/schedule.test.js`, `server/test/proposals.test.js` | `POST /api/schedule/check` with Mai at 09:00 on 2026-10-24 (clash), then 13:00-14:00 and 14:00-16:00 (free); `POST /api/conversations/c-1001/proposals` with the 09:00 slots (409 `schedule_clash`) |
| R2 | `POST /api/bookings` in `server/src/routes/bookings.js`: the conversation must be `Đã chốt lịch` (409 `not_agreed`) and have no booking (409 `already_exists`) before anything is created | `server/test/bookings.test.js` | `POST /api/bookings` for `c-1002` (409 `not_agreed`), then for `c-1001` after the proposal and the agreement (201, `Chờ cọc 30%`) |
| R3 | the same route: price = package + extras from the catalogue, deposit = 30% rounded, remainder = the rest; a body field for an amount, status or customer is refused (400) | `server/test/bookings.test.js` | `POST /api/bookings` with `"price": 1` (400 on `price`); the answer of the real one shows 540.000 and 1.260.000 |
| R7 | `PATCH /api/bookings/:id` runs `checkSchedule` at the new time leaving out the booking itself, and moves the jobs; `POST /api/bookings/:id/cancel` sets `Đã hủy` (only paid bookings hold a time) and deletes the jobs | `server/test/booking-change.test.js` | `PATCH /api/bookings/GS-1021` to Phòng A on 2026-10-24 14:00 (409), to 2026-10-29 10:00 (200); then `POST /api/bookings/GS-1021/cancel` and `POST /api/schedule/check` on its old time (free) |
 
(Rows are added slice by slice.)
 
## 6. Uploads
 
TBD (slice 6).
 
## 7. Sign-in
 
`POST /api/auth/login` checks the e-mail and password (bcrypt) and returns a JWT signed HS256 with `JWT_SECRET`, holding the user id (`sub`) and role, valid 8 hours. Every request after that sends `Authorization: Bearer <token>`; the server verifies the signature and expiry (only HS256 is accepted, so `alg: none` is refused) and takes the role from the token, never from the body. An unknown e-mail and a wrong password give the same answer. Without `JWT_SECRET` the server prints a message and stops.
 
The front end keeps the token in `localStorage` (`gradstudio.token`) so a reload keeps the user. Trade-off: a script running on the page could read it; we accept that because the pages load no third-party scripts, and a cookie would need CSRF protection too.
 
## 8. Payments and reminders
 
TBD (slices 4 and 7).
 
## 9. Product owner decisions
 
- Jobs are created with the booking (as `docs/api/08-jobs.md` says), already given to the person of each slot, so a staff member sees a job from the moment the booking exists. The booking still holds no time until the deposit is paid.
- A cancelled booking stays linked to its conversation, so that conversation takes no new proposal or booking; the admin starts a new conversation. We did not add a rule the contract does not have.
 
TBD (a link to each post relied on, and what it decided).
 
## 10. Not done
 
Everything, at the start of PA#4. Rows come off this list as slices land.
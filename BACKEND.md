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
 
| R4 | `POST /api/payments/result` in `server/src/routes/payments.js`: on a signed success of a deposit it takes a lock, runs `checkSchedule` again, and only then sets `Đã đặt lịch` and `Đã cọc 30%` and writes one reminder per slot; the jobs (and staff) were made with the booking | `server/test/payments.test.js` | start a deposit on a new booking, then send a signed success: 200; for a second booking on the same time the signed success gives 409 `schedule_clash` and its payment is `failed` |
| R8 | `server/src/payments/vnpay.js` (`verifyReturn`: HMAC-SHA512 over the sorted `vnp_` parameters, compared with `timingSafeEqual`, our terminal code checked, duplicate parameters refused) and the amount check in `routes/payments.js`; the same result twice is answered 200 with the same state, a different one 409; wrong signature 400, never 500 | `server/test/payments.test.js` | `POST /api/payments/result` with `status=success` or a changed amount: 400 `invalid_signature`; a query signed with `scripts/vnpay-sign.mjs`: 200 |
 
| R5 | `PUT /api/bookings/:id/selection` in `server/src/routes/gallery.js`: customer of that booking only (403 otherwise), ids must be previews of that booking, no repeats, at most the package's `maxPhotos` (400 on `photoIds`), nothing once the booking is `Đã hủy` or `Hoàn thành` (409); `GET .../photos` is limited to the customer, staff with a job on it, and admins | `server/test/gallery.test.js` | `PUT /api/bookings/GS-1023/selection` as Khoa (403), with `ph-99` (400), with `ph-1`..`ph-3` (200) |
| R6 | `POST /api/bookings/:id/payments` (`routes/payments.js`): remaining only after the shoot jobs are `Hoàn thành` and a photo is chosen; `POST /api/bookings/:id/receive` needs `Đã đặt lịch`, remaining paid, a final link and a choice, then sets `Hoàn thành` (and the conversation); every other status change is refused (409, or 400 for a status in a body) | `server/test/gallery.test.js`, `server/test/payments.test.js` | `POST /api/bookings/GS-1024/receive` (409), `POST /api/bookings/GS-1023/receive` before payment (409 naming what is missing) |
 
| S5 | `POST /api/bookings/:id/previews` in `server/src/routes/gallery.js`: only staff with a job on the booking (checked before the body is read), `multer` memory storage with a 2 MB limit, then `sniff()` reads the first bytes (JPEG `FF D8 FF`, PNG signature) and only then is the file written, under `<uuid>.jpg` or `<uuid>.png` in `UPLOAD_DIR`; the file is served by `GET /api/bookings/:id/previews/:photoId/file` with the stored image type and `nosniff` | `server/test/uploads.test.js` | `curl` of an HTML file named `photo.jpg` declared `image/jpeg` (400 on `file`), of a 3 MB PNG (400), of a JPEG named `../../index.js` (201, stored under a made-up name) |
 
| R9 | `server/src/reminders/send.js` (`sendDueReminders`): sends the e-mail of each reminder that is due (`send_at` not after today), not yet sent, for a booking that is not cancelled; the rows are locked while sending, so two runs never send one twice; a failure marks `Lỗi gửi` and is tried again; `make.js` makes one reminder per slot when the deposit is paid and again when an admin moves the booking; cancelling removes the unsent ones | `server/test/reminder-mail.test.js`, `server/test/reminders.test.js` | pay a deposit, then `npm run reminders`: the mail catcher shows the e-mail with the booking, the time and the room; running it again sends nothing; `GET /api/reminders` shows `Đã gửi` |
 
(Rows are added slice by slice.)
 
## 6. Uploads
 
- **What each upload accepts:** one preview photo per request (`POST /api/bookings/:id/previews`, `multipart/form-data`, field `file`): a JPEG or a PNG, at most 2 MB. The type is decided from the first bytes of the file; its name and the `Content-Type` the client declares are ignored. A file that fails is answered 400 on `fields.file` (too large: "Ảnh tối đa 2 MB.") and is never written, because it is checked in memory before anything goes to disk.
- **Where files go:** the folder named by `UPLOAD_DIR` (default `./uploads` in `server/`, outside `server/src/`), each under a name the server makes up (`<uuid>.jpg` or `.png`). The name the user gave is kept only as the photo's `title` (without folders or control characters). The folder is not committed (`server/.gitignore`).
- **Who may open them:** nobody without a token. `GET /api/bookings/:id/previews/:photoId/file` serves a file to the booking's customer, to staff with a job on it and to admins; another customer, other staff and the superadmin get 403, no token 401. It answers with the stored image type (`image/jpeg` or `image/png`) and `X-Content-Type-Options: nosniff`, never HTML. Because the file needs the token, the front end fetches it with the `Authorization` header and shows it from a blob, not as a plain `<img src>`.
- **Who may add them:** only a staff member with a job on that booking (admins and customers get 403), and not once the booking is `Hoàn thành`.
 
## 7. Sign-in
 
`POST /api/auth/login` checks the e-mail and password (bcrypt) and returns a JWT signed HS256 with `JWT_SECRET`, holding the user id (`sub`) and role, valid 8 hours. Every request after that sends `Authorization: Bearer <token>`; the server verifies the signature and expiry (only HS256 is accepted, so `alg: none` is refused) and takes the role from the token, never from the body. An unknown e-mail and a wrong password give the same answer. Without `JWT_SECRET` the server prints a message and stops.
 
The front end keeps the token in `localStorage` (`gradstudio.token`) so a reload keeps the user. Trade-off: a script running on the page could read it; we accept that because the pages load no third-party scripts, and a cookie would need CSRF protection too.
 
## 8. Payments and reminders
 
**Payments (VNPay sandbox).** `POST /api/bookings/:id/payments` (`kind` deposit or remaining; the amount is worked out from the booking) makes a `pending` payment and returns `redirectUrl`, VNPay's page address signed with HMAC-SHA512. After paying, VNPay sends the customer to `VNP_RETURN_URL` (`/thanh-toan/ket-qua`); that page posts the raw query string to `POST /api/payments/result`. The server trusts only the signature: it recomputes the hash with `VNP_HASH_SECRET`, checks the terminal code and the amount, and only then changes the booking. Everything about the gateway comes from `.env` (`VNP_TMN_CODE`, `VNP_HASH_SECRET`, `VNP_URL`, `VNP_RETURN_URL`); with any of them missing the payment routes answer 503 `payments_unavailable`, nothing is hard-coded.
 
Without a sandbox account you can play the gateway: `node --env-file=.env scripts/vnpay-sign.mjs p-3001 540000` prints a signed return query (add `24` as third argument for a cancelled payment). The tests sign with their own copy of the algorithm in `test/helpers.js`, not with server code.
 
**Reminders.** A deposit success writes one reminder per slot, `reminderLeadHours` (24) before it, channels e-mail and app, `Chờ gửi`; `GET /api/reminders` lists the customer's own. 
 
**How reminders go out.** Two ways, the same code (`server/src/reminders/send.js`): a scheduler started with the server looks for due reminders when it starts and then every `REMINDER_INTERVAL_SECONDS` (60) seconds, so an e-mail leaves within about a minute of its time; and `npm run reminders` (run from `server/`) sends what is due once and exits. Both use the SMTP settings `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`; without `SMTP_HOST` the server says so at start and sends nothing. "Due" is compared with the server's today (`APP_NOW` runs forward from the story's date, as everywhere else). The e-mail is plain text: the label (what and when), the booking id and the place (GradStudio and, for a shoot, the room). Sent once: a reminder is marked `Đã gửi` in the same transaction that holds its row, so a second run, or a run at the same moment, finds nothing to send. An e-mail that fails is marked `Lỗi gửi` (the reason goes to the server log only) and is tried again at the next run. A cancelled booking's unsent reminders are deleted and a moved booking's are made again for the new times.
 
**Admin accounts and settings (G11).** `POST /api/admins` (superadmin only) creates an `admin` with a bcrypt-hashed password; `GET`/`PUT /api/settings` change the opening hours and `reminderLeadHours`, read by the clash check and by the reminders made afterwards.
 
## 9. Product owner decisions
 
- Jobs are created with the booking (as `docs/api/08-jobs.md` says), already given to the person of each slot, so a staff member sees a job from the moment the booking exists. The booking still holds no time until the deposit is paid.
- A cancelled booking stays linked to its conversation, so that conversation takes no new proposal or booking; the admin starts a new conversation. We did not add a rule the contract does not have.
 
TBD (a link to each post relied on, and what it decided).
 
## 10. Not done
 
Everything, at the start of PA#4. Rows come off this list as slices land.
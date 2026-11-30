# GradStudio API contract

This is the contract for the GradStudio API. The React app in `client/` calls only what is written here. The mock (`mock/server.mjs`) answers exactly as written, and in PA#4 the Express server takes the mock's place on the same port.

## Base path and port

Every path starts with `/api`. The mock listens on port 3001 (`PORT` changes it). The client calls relative paths such as `/api/bookings`; the dev server and `vite preview` forward `/api` to `http://localhost:3001`.

## Who is calling

A request that needs sign-in carries the header `Authorization: Bearer <token>`. The token comes from the sign-in endpoint. A request without a token, or with a token the API does not know, gets `401 unauthenticated`. A request with a valid token but the wrong role, or for something that belongs to someone else, gets `403 forbidden`. The catalogue and sign-in need no header.

Roles: `customer`, `admin`, `staff`, `superadmin`.

## Conventions

- JSON in and out, UTF-8, `Content-Type: application/json`. The one upload endpoint uses `multipart/form-data`.
- Ids are strings (`u-linh`, `c-1001`, `GS-1024`).
- Dates are `YYYY-MM-DD`, times are `HH:MM` on a 24-hour clock (Asia/Ho_Chi_Minh), timestamps are ISO 8601 with an offset (`2026-10-20T17:20:00+07:00`).
- Money is a whole number of VND (`1800000`).
- A list endpoint answers a bare JSON array, with no paging. A list with no items is `[]`, never an error.
- In a body table, a key written with a dot (`request.shootType`) is a field inside an object of the body. The same dotted key is used in `fields` of a `400`.
- In examples, a field whose value can be an object or `null` is written `…`: the checker compares the shape of the answer, and `…` means "anything here".
- A time slot is an object `{"kind": "makeup" | "shoot", "staffId": "u-mai", "roomId": "room-b" | null, "start": "13:00", "end": "14:00"}`. `roomId` is `null` for make-up and required for a shoot.

### Status names (exact strings)

| Of | Values |
|---|---|
| Conversation `status` | `Chưa trả lời`, `Đang tư vấn`, `Đã chốt lịch`, `Hoàn thành` |
| Booking `status` | `Chờ cọc 30%`, `Đã đặt lịch`, `Hoàn thành`, `Đã hủy` |
| Booking `paymentStatus` | `Chưa cọc`, `Đã cọc 30%`, `Đã thanh toán đủ` |
| Payment part `status` (deposit, remaining) | `Chưa thanh toán`, `Đã thanh toán` |
| Proposal `status` | `open`, `agreed`, `declined`, `replaced` |
| Payment `status` | `pending`, `succeeded`, `failed` |
| Job `status` | `Chưa bắt đầu`, `Đang thực hiện`, `Hoàn thành` |
| Reminder `emailStatus` | `Chờ gửi`, `Đã gửi`, `Lỗi gửi` |

## Error shape

Every error, from every endpoint, has this one shape:

```json
{"error": {"code": "validation_failed", "message": "Dữ liệu chưa hợp lệ.", "fields": {"email": "Nhập e-mail."}}}
```

- `code` is a short machine-readable word, `message` is a sentence in Vietnamese that the screen can show.
- `fields` exists only on `400 validation_failed`. It has one message per wrong field, keyed by the field name (dotted for nested fields).
- Every other error has `code` and `message` only.

## Status codes

| Status | Meaning | `code` |
|---|---|---|
| 200 | OK | n/a |
| 201 | Created | n/a |
| 400 | A field is missing or wrong | `validation_failed` |
| 401 | No token or an unknown token; or wrong e-mail or password | `unauthenticated`, `invalid_credentials` |
| 403 | The role may not do this, or it belongs to someone else | `forbidden` |
| 404 | The thing does not exist | `not_found` |
| 409 | The request is fine but the state does not allow it | `schedule_clash`, `not_agreed`, `no_open_proposal`, `invalid_state`, `already_exists` |
| 500 | The server failed | `server_error` |

Any endpoint can answer `500 server_error`; it is not repeated in each file.

## Endpoints

Every endpoint of the API. `Step` is the step of the main flow it serves (G1 to G11).

| Method | Path | Who may call it | Step | Described in |
|---|---|---|---|---|
| POST | `/api/auth/login` | anyone | G2 | [01-auth.md](01-auth.md) |
| GET | `/api/auth/me` | any signed-in user | G2 | [01-auth.md](01-auth.md) |
| GET | `/api/services` | anyone | G1 | [02-catalogue.md](02-catalogue.md) |
| GET | `/api/packages` | anyone | G1 | [02-catalogue.md](02-catalogue.md) |
| GET | `/api/extras` | anyone | G1, G3 | [02-catalogue.md](02-catalogue.md) |
| GET | `/api/photos` | anyone | G1 | [02-catalogue.md](02-catalogue.md) |
| GET | `/api/reviews` | anyone | G1 | [02-catalogue.md](02-catalogue.md) |
| GET | `/api/conversations` | customer (own), admin (all) | G3, G4 | [03-chat.md](03-chat.md) |
| POST | `/api/conversations` | customer | G3 | [03-chat.md](03-chat.md) |
| GET | `/api/conversations/:id` | customer (own), admin | G3, G4, G6 | [03-chat.md](03-chat.md) |
| POST | `/api/conversations/:id/messages` | customer (own), admin | G3, G4 | [03-chat.md](03-chat.md) |
| POST | `/api/conversations/:id/proposals` | admin | G5 | [03-chat.md](03-chat.md) |
| POST | `/api/conversations/:id/agreement` | customer (own) | G6 | [03-chat.md](03-chat.md) |
| GET | `/api/resources` | admin | G5, G10 | [04-schedule.md](04-schedule.md) |
| POST | `/api/schedule/check` | admin | G5, G10 | [04-schedule.md](04-schedule.md) |
| GET | `/api/bookings` | customer (own), admin (all) | G7, G10 | [05-bookings.md](05-bookings.md) |
| POST | `/api/bookings` | admin | G6 | [05-bookings.md](05-bookings.md) |
| GET | `/api/bookings/:id` | customer (own), admin | G6, G7, G9, G10 | [05-bookings.md](05-bookings.md) |
| PATCH | `/api/bookings/:id` | admin | G10 | [05-bookings.md](05-bookings.md) |
| POST | `/api/bookings/:id/cancel` | admin | G10 | [05-bookings.md](05-bookings.md) |
| PUT | `/api/bookings/:id/final-link` | admin | G10 | [05-bookings.md](05-bookings.md) |
| POST | `/api/bookings/:id/payments` | customer (own) | G7, G9 | [06-payments.md](06-payments.md) |
| GET | `/api/payments/:id` | customer (own) | G7, G9 | [06-payments.md](06-payments.md) |
| POST | `/api/payments/:id/result` | customer (own) | G7, G9 | [06-payments.md](06-payments.md) |
| GET | `/api/reminders` | customer (own) | G7 | [07-reminders.md](07-reminders.md) |
| GET | `/api/jobs` | staff (own), admin (all) | G8 | [08-jobs.md](08-jobs.md) |
| GET | `/api/jobs/:id` | staff (own), admin | G8 | [08-jobs.md](08-jobs.md) |
| PATCH | `/api/jobs/:id` | staff (own) | G8 | [08-jobs.md](08-jobs.md) |
| GET | `/api/bookings/:id/photos` | customer (own), staff (assigned), admin | G8, G9 | [09-gallery.md](09-gallery.md) |
| POST | `/api/bookings/:id/previews` | staff (assigned) | G8 | [09-gallery.md](09-gallery.md) |
| PUT | `/api/bookings/:id/selection` | customer (own) | G9 | [09-gallery.md](09-gallery.md) |
| POST | `/api/bookings/:id/receive` | customer (own) | G9 | [09-gallery.md](09-gallery.md) |
| GET | `/api/admins` | superadmin | G11 | [10-admin.md](10-admin.md) |
| POST | `/api/admins` | superadmin | G11 | [10-admin.md](10-admin.md) |
| GET | `/api/settings` | superadmin | G11 | [10-admin.md](10-admin.md) |
| PUT | `/api/settings` | superadmin | G11 | [10-admin.md](10-admin.md) |

## Files

One file per resource, numbered so the checker sends the examples in the order of the flow (this file first, then the others in alphabetical order, each from top to bottom, all to one mock that is not restarted). An example that creates or changes something changes what the next ones get. Each file ends with a `## Changes` section.

## Changes

- 2026-11-30: first version of this file, with the full endpoint table, the conventions and the error shape. The resource files `01` to `03` come with it.
- 2026-11-30: resource files `04` to `10` added (schedule, bookings, payments, reminders, jobs, gallery, admin). The endpoint table did not change.
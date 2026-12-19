# Reminders

What the studio will remind the customer about, and when (step G7). A reminder is made for a booking when its deposit is paid. One reminder is made for each slot of the booking. It goes out `reminderLeadHours` (from `GET /api/settings`, 24 by default) before the start of that slot. The `email` channel is a real e-mail, sent by SMTP to the customer's address with the booking id, the time and the place (the studio and, for a shoot, the room). The server sends it when it is due: a scheduler inside the server looks every `REMINDER_INTERVAL_SECONDS` (60) seconds, and `npm run reminders` does the same once, by hand. A reminder is sent once; running it again sends nothing new. If the e-mail cannot be sent, `emailStatus` becomes `Lỗi gửi` and the next run tries again. When a booking is cancelled, its reminders that were not sent are removed; when an admin moves a booking (`PATCH /api/bookings/:id`), the reminders that were not sent are made again for the new times.

## GET /api/reminders

Who may call it: customer (their own reminders). Staff and admin get `403`.

Answers `200` with an array, the one that goes out latest first; `[]` when there is none. Each item:

| Field | Type | Meaning |
|---|---|---|
| `id` | string | for example `r-1` |
| `bookingId` | string | the booking it is about |
| `label` | string | what it reminds of, in a sentence |
| `sendAt` | string | when it goes out (timestamp with offset) |
| `channels` | array of strings | where it goes: `email`, `app` |
| `emailStatus` | string | `Chờ gửi` (not sent yet), `Đã gửi` or `Lỗi gửi` |

| Status | When |
|---|---|
| 200 | always for a customer |
| 401 | no token |
| 403 | not a customer |

Linh's reminders on a fresh seed: an earlier reminder about GS-1023 has been sent.

```http
GET /api/reminders
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

[
  {"id": "r-1", "bookingId": "GS-1023", "label": "Nhắc thanh toán 70% còn lại của booking GS-1023.", "sendAt": "2026-10-18T09:00:00+07:00", "channels": ["email"], "emailStatus": "Đã gửi"}
]
```

When the deposit of GS-1024 is paid (the signed result of `06-payments.md`, which only the gateway can produce, so it is not an example), two reminders are added, one for each slot, and the list becomes (the two new reminders are `Đã gửi` once the server has sent them, a minute later at most, because both are already due in the story's time):

```json
[
  {"id": "r-3", "bookingId": "GS-1024", "label": "Nhắc lịch chụp: Tốt nghiệp cá nhân, 14:00 ngày 24/10/2026, Phòng B.", "sendAt": "2026-10-23T14:00:00+07:00", "channels": ["email", "app"], "emailStatus": "Chờ gửi"},
  {"id": "r-2", "bookingId": "GS-1024", "label": "Nhắc lịch makeup với Mai, 13:00 ngày 24/10/2026.", "sendAt": "2026-10-23T13:00:00+07:00", "channels": ["email", "app"], "emailStatus": "Chờ gửi"},
  {"id": "r-1", "bookingId": "GS-1023", "label": "Nhắc thanh toán 70% còn lại của booking GS-1023.", "sendAt": "2026-10-18T09:00:00+07:00", "channels": ["email"], "emailStatus": "Đã gửi"}
]
```

An admin has no reminders of their own:

```http
GET /api/reminders
Authorization: Bearer {{token:thao}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "forbidden", "message": "Chỉ khách hàng mới xem được nhắc lịch."}}
```

## Changes

- 2026-11-30: first version.
- 2026-11-30: said that one reminder is made per slot, each `reminderLeadHours` before its slot (the text said "the earliest time of the booking", the examples showed per slot).
- 2026-12-13 (PA#4): the file works on a fresh seed: the example shows the reminders of the seed (the deposit of GS-1024 can only be paid through the gateway, so the list after it is shown as a block that is not sent).
- 2026-12-15 (PA#4, slice 7): the reminder e-mails are real (SMTP, `npm run reminders` and the in-server scheduler); a cancelled booking's unsent reminders are removed and a moved booking's are made again. The examples did not change: the sending itself is shown by the tests (`server/test/reminder-mail.test.js`), because the list after a deposit needs a payment only the gateway can sign.
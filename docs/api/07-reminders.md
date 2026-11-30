# Reminders

What the studio will remind the customer about, and when (step G7). A reminder is made for a booking when its deposit is paid. The time it goes out is the number of hours before the earliest time of the booking that `GET /api/settings` gives as `reminderLeadHours` (24 by default). The prototype sends no real e-mail: `emailStatus` says what would have happened.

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
| `emailStatus` | string | `Chờ gửi`, `Đã gửi` or `Lỗi gửi` |

| Status | When |
|---|---|
| 200 | always for a customer |
| 401 | no token |
| 403 | not a customer |

Linh has paid the deposit of GS-1024 (24/10/2026, make-up at 13:00, shoot at 14:00), and an earlier reminder about GS-1023 has been sent:

```http
GET /api/reminders
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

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
# Schedule

The people and rooms the studio can book, and the clash check (steps G5 and G10). Both endpoints are for the admin.

The check looks at three things: the opening hours (see `GET /api/settings`, 08:00 to 18:00 by default), the time a person or room is already busy (fixed busy times, and bookings whose deposit is paid: `Đã đặt lịch` or `Hoàn thành`), and that the same person or room is not used twice at the same time. A proposal that is still waiting for the customer does not block anything: only a booking holds a time, and only after its deposit is paid.

## GET /api/resources

Who may call it: admin.

Answers `200` with an object with two lists:

| Field | Type | Meaning |
|---|---|---|
| `staff` | array | `id`, `name`, `skill` (`makeup` or `photographer`) |
| `rooms` | array | `id`, `name` |

| Status | When |
|---|---|
| 200 | always for an admin |
| 401 | no token |
| 403 | not an admin |

```http
GET /api/resources
Authorization: Bearer {{token:thao}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "staff": [
    {"id": "u-mai", "name": "Mai", "skill": "makeup"},
    {"id": "u-tuan", "name": "Tuấn", "skill": "photographer"}
  ],
  "rooms": [
    {"id": "room-a", "name": "Phòng A"},
    {"id": "room-b", "name": "Phòng B"}
  ]
}
```

## POST /api/schedule/check

Who may call it: admin. Asks whether a date and a list of slots can be held, without changing anything.

Body:

| Field | Type | Required | Limits |
|---|---|---|---|
| `date` | string | yes | `YYYY-MM-DD` |
| `slots` | array of time slots | yes | 1 to 4 slots, as in the README |
| `ignoreBookingId` | string | no | a booking whose own times are not counted (used when changing that booking) |

Answers:

| Status | When | Body |
|---|---|---|
| 200 | the check ran, with or without a clash | `clash` (true or false), `reasons` (array of sentences, empty when there is no clash), `alternative` (a free time `{"date", "slots"}` that keeps the order and lengths, or `null`), `message` (one sentence to show) |
| 400 | a field is wrong | error with `fields` (`date`, `slots`) |
| 401 | no token | error |
| 403 | not an admin | error |

The customer wanted 09:00 on 24/10/2026 and Mai is busy 08:00 to 12:00, so there is a clash and the first free time is offered:

```http
POST /api/schedule/check
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"date": "2026-10-24", "slots": [{"kind": "makeup", "staffId": "u-mai", "roomId": null, "start": "09:00", "end": "10:00"}, {"kind": "shoot", "staffId": "u-tuan", "roomId": "room-b", "start": "10:00", "end": "12:00"}]}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "clash": true,
  "reasons": ["Mai bận từ 08:00 đến 12:00 ngày 24/10/2026."],
  "alternative": …,
  "message": "Trùng lịch: Mai bận từ 08:00 đến 12:00 ngày 24/10/2026. Thời gian trống gần nhất: makeup 12:00-13:00, chụp 13:00-15:00."
}
```

The time the studio proposes instead is free:

```http
POST /api/schedule/check
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"date": "2026-10-24", "slots": [{"kind": "makeup", "staffId": "u-mai", "roomId": null, "start": "13:00", "end": "14:00"}, {"kind": "shoot", "staffId": "u-tuan", "roomId": "room-b", "start": "14:00", "end": "16:00"}]}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "clash": false,
  "reasons": [],
  "alternative": …,
  "message": "Không trùng lịch. Có thể đề xuất thời gian này."
}
```

No slot:

```http
POST /api/schedule/check
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"date": "2026-10-24", "slots": []}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "validation_failed", "message": "Dữ liệu chưa hợp lệ.", "fields": {"slots": "Chọn ít nhất một khung giờ."}}}
```

A customer may not ask:

```http
POST /api/schedule/check
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"date": "2026-10-24", "slots": [{"kind": "shoot", "staffId": "u-tuan", "roomId": "room-b", "start": "14:00", "end": "16:00"}]}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "forbidden", "message": "Chỉ quản lý studio mới kiểm tra lịch."}}
```

## Changes

- 2026-11-30: first version.
- 2026-11-30: said which bookings block a time (only those with the deposit paid) and that the order of slots is not checked.
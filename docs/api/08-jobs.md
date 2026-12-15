# Jobs

A job is one slot of a booking given to one staff member: a make-up job or a shoot job (step G8). The jobs are created with the booking, move with it when the admin changes its time, and disappear when it is cancelled.

Shapes used below:

| Shape | Fields |
|---|---|
| job (list item) | `id`, `bookingId`, `kind` (`makeup` or `shoot`), `status`, `date`, `start`, `end`, `room` (`id`, `name`, or `null` for make-up), `customerName`, `shootType` |
| job (detail) | the list item plus `staff` (`id`, `name`), `packageName`, `previewCount` (how many preview photos the booking has) |

Job `status` is `Chưa bắt đầu`, `Đang thực hiện` or `Hoàn thành`, and moves one step forward at a time.

## Setup of the examples

This file works on a fresh seed. The three examples below create the booking `GS-1024` and its jobs `j-2004` and `j-2005` that the later examples use (the same requests as in `03-chat.md` and `05-bookings.md`).

```http
POST /api/conversations/c-1001/proposals
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"date": "2026-10-24", "slots": [{"kind": "makeup", "staffId": "u-mai", "roomId": null, "start": "13:00", "end": "14:00"}, {"kind": "shoot", "staffId": "u-tuan", "roomId": "room-b", "start": "14:00", "end": "16:00"}]}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "proposal": {"id": "pr-1", "status": "open", "date": "2026-10-24", "slots": [{"kind": "makeup", "staffId": "u-mai", "roomId": null, "start": "13:00", "end": "14:00"}, {"kind": "shoot", "staffId": "u-tuan", "roomId": "room-b", "start": "14:00", "end": "16:00"}], "proposedAt": "2026-10-23T14:00:00+07:00"},
  "message": {"id": "m-7", "sender": {"id": "u-thao", "name": "Thảo", "role": "admin"}, "kind": "proposal", "text": "Đề xuất: makeup 13:00-14:00 với Mai, chụp 14:00-16:00 với Tuấn ở Phòng B, thứ Bảy 24/10/2026.", "payload": …, "sentAt": "2026-10-23T14:00:00+07:00"}
}
```

```http
POST /api/conversations/c-1001/agreement
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"decision": "agreed"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "status": "Đã chốt lịch",
  "proposal": {"id": "pr-1", "status": "agreed", "date": "2026-10-24", "slots": [{"kind": "makeup", "staffId": "u-mai", "roomId": null, "start": "13:00", "end": "14:00"}, {"kind": "shoot", "staffId": "u-tuan", "roomId": "room-b", "start": "14:00", "end": "16:00"}], "proposedAt": "2026-10-23T14:00:00+07:00"},
  "message": {"id": "m-8", "sender": {"id": "u-linh", "name": "Linh", "role": "customer"}, "kind": "agreement", "text": "Dạ ổn ạ, mình chọn khung giờ này nhé.", "payload": …, "sentAt": "2026-10-23T14:00:00+07:00"}
}
```

```http
POST /api/bookings
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"conversationId": "c-1001", "packageId": "pk-grad-premium", "shootType": "Tốt nghiệp cá nhân", "date": "2026-10-24", "slots": [{"kind": "makeup", "staffId": "u-mai", "roomId": null, "start": "13:00", "end": "14:00"}, {"kind": "shoot", "staffId": "u-tuan", "roomId": "room-b", "start": "14:00", "end": "16:00"}]}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "id": "GS-1024",
  "customer": {"id": "u-linh", "name": "Linh"},
  "package": {"id": "pk-grad-premium", "name": "Gói Tốt nghiệp Premium"},
  "shootType": "Tốt nghiệp cá nhân",
  "date": "2026-10-24",
  "status": "Chờ cọc 30%",
  "paymentStatus": "Chưa cọc",
  "price": 1800000,
  "conversationId": "c-1001",
  "slots": [{"kind": "makeup", "staffId": "u-mai", "roomId": null, "start": "13:00", "end": "14:00"}, {"kind": "shoot", "staffId": "u-tuan", "roomId": "room-b", "start": "14:00", "end": "16:00"}],
  "extras": [],
  "deposit": {"percent": 30, "amount": 540000, "status": "Chưa thanh toán"},
  "remaining": {"percent": 70, "amount": 1260000, "status": "Chưa thanh toán"},
  "finalLink": …
}
```

## GET /api/jobs

Who may call it: staff (their own jobs), admin (all jobs). Answers `200` with an array ordered by date and start time; `[]` when there is none. A customer or a superadmin gets `403`.

Tuấn's jobs:

```http
GET /api/jobs
Authorization: Bearer {{token:tuan}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

[
  {"id": "j-2001", "bookingId": "GS-1023", "kind": "shoot", "status": "Đang thực hiện", "date": "2026-10-17", "start": "10:00", "end": "12:00", "room": {"id": "room-b", "name": "Phòng B"}, "customerName": "Linh", "shootType": "Tốt nghiệp cá nhân"},
  {"id": "j-2005", "bookingId": "GS-1024", "kind": "shoot", "status": "Chưa bắt đầu", "date": "2026-10-24", "start": "14:00", "end": "16:00", "room": {"id": "room-b", "name": "Phòng B"}, "customerName": "Linh", "shootType": "Tốt nghiệp cá nhân"}
]
```

The admin sees every job:

```http
GET /api/jobs
Authorization: Bearer {{token:thao}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

[
  {"id": "j-2002", "bookingId": "GS-1023", "kind": "makeup", "status": "Hoàn thành", "date": "2026-10-17", "start": "09:00", "end": "10:00", "room": …, "customerName": "Linh", "shootType": "Tốt nghiệp cá nhân"},
  {"id": "j-2001", "bookingId": "GS-1023", "kind": "shoot", "status": "Đang thực hiện", "date": "2026-10-17", "start": "10:00", "end": "12:00", "room": {"id": "room-b", "name": "Phòng B"}, "customerName": "Linh", "shootType": "Tốt nghiệp cá nhân"},
  {"id": "j-2004", "bookingId": "GS-1024", "kind": "makeup", "status": "Chưa bắt đầu", "date": "2026-10-24", "start": "13:00", "end": "14:00", "room": …, "customerName": "Linh", "shootType": "Tốt nghiệp cá nhân"},
  {"id": "j-2005", "bookingId": "GS-1024", "kind": "shoot", "status": "Chưa bắt đầu", "date": "2026-10-24", "start": "14:00", "end": "16:00", "room": {"id": "room-b", "name": "Phòng B"}, "customerName": "Linh", "shootType": "Tốt nghiệp cá nhân"}
]
```

## GET /api/jobs/:id

Who may call it: the staff member the job is given to, or an admin. Answers `200` with the job (detail).

| Status | When |
|---|---|
| 200 | found |
| 401 | no token |
| 403 | staff asks for a job that is not theirs, or the role is customer or superadmin |
| 404 | no job with that id |

```http
GET /api/jobs/j-2001
Authorization: Bearer {{token:tuan}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "j-2001",
  "bookingId": "GS-1023",
  "kind": "shoot",
  "status": "Đang thực hiện",
  "date": "2026-10-17",
  "start": "10:00",
  "end": "12:00",
  "room": {"id": "room-b", "name": "Phòng B"},
  "customerName": "Linh",
  "shootType": "Tốt nghiệp cá nhân",
  "staff": {"id": "u-tuan", "name": "Tuấn"},
  "packageName": "Gói Tốt nghiệp Premium",
  "previewCount": 6
}
```

Mai asks for Tuấn's job:

```http
GET /api/jobs/j-2001
Authorization: Bearer {{token:mai}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "forbidden", "message": "Công việc này không được giao cho bạn."}}
```

```http
GET /api/jobs/j-9999
Authorization: Bearer {{token:tuan}}
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error": {"code": "not_found", "message": "Không tìm thấy công việc."}}
```

## PATCH /api/jobs/:id

Who may call it: the staff member the job is given to. Moves the job one step forward.

Body: `status` (string, required): `Đang thực hiện` for a job that is `Chưa bắt đầu`, or `Hoàn thành` for a job that is `Đang thực hiện`.

| Status | When | Body |
|---|---|---|
| 200 | changed | the job (detail) |
| 400 | `status` is missing or not one of the three names | error with `fields.status` |
| 401 | no token | error |
| 403 | not their job, or not staff | error |
| 404 | no job with that id | error |
| 409 | `invalid_state` (a step skipped, or backwards) | error |

Skipping a step:

```http
PATCH /api/jobs/j-2005
Authorization: Bearer {{token:tuan}}
Content-Type: application/json

{"status": "Hoàn thành"}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "invalid_state", "message": "Công việc phải chuyển qua Đang thực hiện trước."}}
```

A name that is not a status:

```http
PATCH /api/jobs/j-2005
Authorization: Bearer {{token:tuan}}
Content-Type: application/json

{"status": "Đang làm"}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "validation_failed", "message": "Dữ liệu chưa hợp lệ.", "fields": {"status": "Chọn Chưa bắt đầu, Đang thực hiện hoặc Hoàn thành."}}}
```

An admin may read jobs but not change them:

```http
PATCH /api/jobs/j-2005
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"status": "Đang thực hiện"}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "forbidden", "message": "Chỉ nhân viên được giao mới cập nhật công việc."}}
```

The right step:

```http
PATCH /api/jobs/j-2001
Authorization: Bearer {{token:tuan}}
Content-Type: application/json

{"status": "Hoàn thành"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "j-2001",
  "bookingId": "GS-1023",
  "kind": "shoot",
  "status": "Hoàn thành",
  "date": "2026-10-17",
  "start": "10:00",
  "end": "12:00",
  "room": {"id": "room-b", "name": "Phòng B"},
  "customerName": "Linh",
  "shootType": "Tốt nghiệp cá nhân",
  "staff": {"id": "u-tuan", "name": "Tuấn"},
  "packageName": "Gói Tốt nghiệp Premium",
  "previewCount": 6
}
```

## Changes

- 2026-11-30: first version.
- 2026-12-13 (PA#4): the file works on a fresh seed: the examples under *Setup of the examples* create `GS-1024` and its jobs.
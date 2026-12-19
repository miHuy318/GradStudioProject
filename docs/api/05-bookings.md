# Bookings

A booking is created by an admin from a conversation whose customer has agreed (step G6). The admin lists, changes and cancels bookings and adds the final file link (step G10). The customer reads their own bookings (steps G7 and G9).

A booking's `status` goes `Chờ cọc 30%` (created, deposit not paid) → `Đã đặt lịch` (deposit paid, time held) → `Hoàn thành` (the customer received the photos). An admin can cancel a booking that is `Chờ cọc 30%` or `Đã đặt lịch`: it becomes `Đã hủy`, its time is free again and its jobs disappear from the staff lists.

Shapes used below:

| Shape | Fields |
|---|---|
| booking (list item) | `id`, `customer` (`id`, `name`), `package` (`id`, `name`), `shootType`, `date`, `status`, `paymentStatus`, `price` |
| booking (detail) | the list item plus `conversationId` (string, or `null` for a booking made at the studio), `slots` (time slots), `extras` (array of `id`, `name`, `price`), `deposit` and `remaining` (each `percent`, `amount`, `status`), `finalLink` |
| `price` | the package price plus the extras |
| `deposit` / `remaining` | 30% and 70% of `price`, rounded to whole VND; `status` is `Chưa thanh toán` or `Đã thanh toán` |
| `finalLink` | the address of the finished photos, or `null`. A customer gets it only after the remaining 70% is paid; an admin always gets it |

Answers that return a booking return the detail shape.

## Setup of the examples

This file works on a fresh seed. The two examples below create what the later ones need (Linh agrees in the chat, as in step G6); they are the same requests as in `03-chat.md`.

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

## POST /api/bookings

Who may call it: admin. The customer has agreed to a time in the conversation; this creates the booking for it (the **Tạo booking** button).

Body:

| Field | Type | Required | Limits |
|---|---|---|---|
| `conversationId` | string | yes | a conversation that exists |
| `packageId` | string | yes | an id from `GET /api/packages` |
| `shootType` | string | yes | one of the service's `shootTypes` |
| `date` | string | yes | `YYYY-MM-DD` |
| `slots` | array of time slots | yes | 1 to 4 slots |
| `extraIds` | array of strings | no | ids from `GET /api/extras` |

The checks run in this order: fields (400), conversation (404), conversation agreed (`not_agreed`), no booking yet (`already_exists`), clash (`schedule_clash`).

The server works out the money itself: `price` is the package price plus the extras, `deposit.amount` is 30% of `price` rounded to whole VND, and `remaining.amount` is `price` minus `deposit.amount`. The body has no field for an amount, a status or a customer: sending `price`, `deposit`, `remaining`, `status` or `customerId` (or any other field not in the table) gets `400` with that field in `fields`, and nothing is created.

Answers:

| Status | When | Body |
|---|---|---|
| 201 | created, status `Chờ cọc 30%`, the conversation keeps `Đã chốt lịch` and gets this `bookingId`, one job is created for each slot | the booking (detail) |
| 400 | a field is missing or wrong | error with `fields` |
| 401 | no token | error |
| 403 | not an admin | error |
| 404 | no such conversation | error |
| 409 | `not_agreed` (the conversation is not `Đã chốt lịch`), `already_exists` (it already has a booking), `schedule_clash` (a person or room is busy; the message says who and when) | error |

The conversation `c-1002` has not been answered, so no booking:

```http
POST /api/bookings
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"conversationId": "c-1002", "packageId": "pk-grad-premium", "shootType": "Tốt nghiệp cá nhân", "date": "2026-10-24", "slots": [{"kind": "shoot", "staffId": "u-tuan", "roomId": "room-b", "start": "14:00", "end": "16:00"}]}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "not_agreed", "message": "Khách hàng chưa đồng ý lịch nên chưa tạo được booking."}}
```

Fields missing:

```http
POST /api/bookings
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"conversationId": "c-1001"}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "validation_failed", "message": "Dữ liệu chưa hợp lệ.", "fields": {"packageId": "Chọn gói.", "shootType": "Chọn loại chụp.", "date": "Chọn ngày.", "slots": "Chọn ít nhất một khung giờ."}}}
```

The slots the admin typed overlap Mai's busy time:

```http
POST /api/bookings
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"conversationId": "c-1001", "packageId": "pk-grad-premium", "shootType": "Tốt nghiệp cá nhân", "date": "2026-10-24", "slots": [{"kind": "makeup", "staffId": "u-mai", "roomId": null, "start": "09:00", "end": "10:00"}, {"kind": "shoot", "staffId": "u-tuan", "roomId": "room-b", "start": "10:00", "end": "12:00"}]}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "schedule_clash", "message": "Trùng lịch: Mai bận từ 08:00 đến 12:00 ngày 24/10/2026."}}
```

The booking for the time Linh agreed to (price 1.800.000 đ, deposit 30% 540.000 đ):

```http
POST /api/bookings
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"conversationId": "c-1001", "packageId": "pk-grad-premium", "shootType": "Tốt nghiệp cá nhân", "date": "2026-10-24", "slots": [{"kind": "makeup", "staffId": "u-mai", "roomId": null, "start": "13:00", "end": "14:00"}, {"kind": "shoot", "staffId": "u-tuan", "roomId": "room-b", "start": "14:00", "end": "16:00"}], "extraIds": []}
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
  "slots": [
    {"kind": "makeup", "staffId": "u-mai", "roomId": null, "start": "13:00", "end": "14:00"},
    {"kind": "shoot", "staffId": "u-tuan", "roomId": "room-b", "start": "14:00", "end": "16:00"}
  ],
  "extras": [],
  "deposit": {"percent": 30, "amount": 540000, "status": "Chưa thanh toán"},
  "remaining": {"percent": 70, "amount": 1260000, "status": "Chưa thanh toán"},
  "finalLink": …
}
```

The same conversation again:

```http
POST /api/bookings
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"conversationId": "c-1001", "packageId": "pk-grad-premium", "shootType": "Tốt nghiệp cá nhân", "date": "2026-10-24", "slots": [{"kind": "shoot", "staffId": "u-tuan", "roomId": "room-b", "start": "14:00", "end": "16:00"}]}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "already_exists", "message": "Cuộc trò chuyện này đã có booking."}}
```

## GET /api/bookings

Who may call it: customer (their own), admin (all). Answers `200` with an array of bookings (list item), highest id first; `[]` when there is none. A staff member or a superadmin gets `403`.

```http
GET /api/bookings
Authorization: Bearer {{token:thao}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

[
  {"id": "GS-1024", "customer": {"id": "u-linh", "name": "Linh"}, "package": {"id": "pk-grad-premium", "name": "Gói Tốt nghiệp Premium"}, "shootType": "Tốt nghiệp cá nhân", "date": "2026-10-24", "status": "Chờ cọc 30%", "paymentStatus": "Chưa cọc", "price": 1800000},
  {"id": "GS-1023", "customer": {"id": "u-linh", "name": "Linh"}, "package": {"id": "pk-grad-premium", "name": "Gói Tốt nghiệp Premium"}, "shootType": "Tốt nghiệp cá nhân", "date": "2026-10-17", "status": "Đã đặt lịch", "paymentStatus": "Đã cọc 30%", "price": 1800000},
  {"id": "GS-1021", "customer": {"id": "u-minh", "name": "Nguyễn Quốc Minh"}, "package": {"id": "pk-portrait-cv", "name": "Gói Chân dung CV"}, "shootType": "Chân dung CV", "date": "2026-10-28", "status": "Đã đặt lịch", "paymentStatus": "Đã cọc 30%", "price": 690000}
]
```

Linh sees only her own:

```http
GET /api/bookings
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

[
  {"id": "GS-1024", "customer": {"id": "u-linh", "name": "Linh"}, "package": {"id": "pk-grad-premium", "name": "Gói Tốt nghiệp Premium"}, "shootType": "Tốt nghiệp cá nhân", "date": "2026-10-24", "status": "Chờ cọc 30%", "paymentStatus": "Chưa cọc", "price": 1800000},
  {"id": "GS-1023", "customer": {"id": "u-linh", "name": "Linh"}, "package": {"id": "pk-grad-premium", "name": "Gói Tốt nghiệp Premium"}, "shootType": "Tốt nghiệp cá nhân", "date": "2026-10-17", "status": "Đã đặt lịch", "paymentStatus": "Đã cọc 30%", "price": 1800000}
]
```

## GET /api/bookings/:id

Who may call it: the customer of that booking, or an admin. Answers `200` with the booking (detail).

| Status | When |
|---|---|
| 200 | found |
| 401 | no token |
| 403 | a customer asks for a booking that is not theirs, or the role is staff or superadmin |
| 404 | no booking with that id |

```http
GET /api/bookings/GS-1024
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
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
  "slots": [
    {"kind": "makeup", "staffId": "u-mai", "roomId": null, "start": "13:00", "end": "14:00"},
    {"kind": "shoot", "staffId": "u-tuan", "roomId": "room-b", "start": "14:00", "end": "16:00"}
  ],
  "extras": [],
  "deposit": {"percent": 30, "amount": 540000, "status": "Chưa thanh toán"},
  "remaining": {"percent": 70, "amount": 1260000, "status": "Chưa thanh toán"},
  "finalLink": …
}
```

```http
GET /api/bookings/GS-9999
Authorization: Bearer {{token:thao}}
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error": {"code": "not_found", "message": "Không tìm thấy booking."}}
```

## PATCH /api/bookings/:id

Who may call it: admin. Changes the date and the slots of a booking that is `Chờ cọc 30%` or `Đã đặt lịch`. The clash check runs again at the new time (the booking's own old time does not count), and the booking's jobs move with it. If its deposit is paid, the reminders that were not sent yet are made again for the new times (`07-reminders.md`).

Body: `date` (string, `YYYY-MM-DD`) and `slots` (array of time slots, 1 to 4), both required. The jobs follow the slots in order: each job keeps its id and its status and takes the time, the person and the room of the slot at the same position; when there are fewer slots the last jobs are removed, and when there are more, new jobs (`Chưa bắt đầu`) are added. Any other field gets `400`.

| Status | When | Body |
|---|---|---|
| 200 | changed | the booking (detail) |
| 400 | a field is wrong | error with `fields` (`date`, `slots`) |
| 401, 403, 404 | no token, not an admin, no such booking | error |
| 409 | `schedule_clash` at the new time, or `invalid_state` (the booking is `Hoàn thành` or `Đã hủy`) | error |

A new time that clashes (Phòng A is busy 14:00 to 16:00 on 24/10/2026):

```http
PATCH /api/bookings/GS-1021
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"date": "2026-10-24", "slots": [{"kind": "shoot", "staffId": "u-tuan", "roomId": "room-a", "start": "14:00", "end": "15:00"}]}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "schedule_clash", "message": "Trùng lịch: Phòng A bận từ 14:00 đến 16:00 ngày 24/10/2026."}}
```

A free new time:

```http
PATCH /api/bookings/GS-1021
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"date": "2026-10-29", "slots": [{"kind": "shoot", "staffId": "u-tuan", "roomId": "room-a", "start": "10:00", "end": "11:00"}]}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "GS-1021",
  "customer": {"id": "u-minh", "name": "Nguyễn Quốc Minh"},
  "package": {"id": "pk-portrait-cv", "name": "Gói Chân dung CV"},
  "shootType": "Chân dung CV",
  "date": "2026-10-29",
  "status": "Đã đặt lịch",
  "paymentStatus": "Đã cọc 30%",
  "price": 690000,
  "conversationId": …,
  "slots": [
    {"kind": "shoot", "staffId": "u-tuan", "roomId": "room-a", "start": "10:00", "end": "11:00"}
  ],
  "extras": [],
  "deposit": {"percent": 30, "amount": 207000, "status": "Đã thanh toán"},
  "remaining": {"percent": 70, "amount": 483000, "status": "Chưa thanh toán"},
  "finalLink": …
}
```

## POST /api/bookings/:id/cancel

Who may call it: admin. No body. Cancels a booking that is `Chờ cọc 30%` or `Đã đặt lịch`. The prototype does not move money: a refund is outside this contract. The reminders that were not sent yet are removed, so a cancelled booking gets no e-mail (`07-reminders.md`).

| Status | When | Body |
|---|---|---|
| 200 | cancelled, `status` is `Đã hủy` | the booking (detail) |
| 401, 403, 404 | no token, not an admin, no such booking | error |
| 409 | `invalid_state` (the booking is `Hoàn thành` or already `Đã hủy`) | error |

```http
POST /api/bookings/GS-1021/cancel
Authorization: Bearer {{token:thao}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "GS-1021",
  "customer": {"id": "u-minh", "name": "Nguyễn Quốc Minh"},
  "package": {"id": "pk-portrait-cv", "name": "Gói Chân dung CV"},
  "shootType": "Chân dung CV",
  "date": "2026-10-29",
  "status": "Đã hủy",
  "paymentStatus": "Đã cọc 30%",
  "price": 690000,
  "conversationId": …,
  "slots": [
    {"kind": "shoot", "staffId": "u-tuan", "roomId": "room-a", "start": "10:00", "end": "11:00"}
  ],
  "extras": [],
  "deposit": {"percent": 30, "amount": 207000, "status": "Đã thanh toán"},
  "remaining": {"percent": 70, "amount": 483000, "status": "Chưa thanh toán"},
  "finalLink": …
}
```

Cancelling it again:

```http
POST /api/bookings/GS-1021/cancel
Authorization: Bearer {{token:thao}}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "invalid_state", "message": "Booking này đã hủy."}}
```

## PUT /api/bookings/:id/final-link

Who may call it: admin. Sets (or replaces) the address of the finished photos. The customer sees it, and can press **Nhận ảnh**, only after the remaining 70% is paid.

Body: `url` (string, required, an `https://` address, up to 500 characters).

| Status | When | Body |
|---|---|---|
| 200 | saved | the booking (detail) |
| 400 | `url` is missing or does not start with `https://` | error with `fields.url` |
| 401, 403, 404 | no token, not an admin, no such booking | error |
| 409 | `invalid_state` (the booking is `Đã hủy`) | error |

```http
PUT /api/bookings/GS-1023/final-link
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"url": "http://example.com/anh"}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "validation_failed", "message": "Dữ liệu chưa hợp lệ.", "fields": {"url": "Nhập địa chỉ bắt đầu bằng https://."}}}
```

```http
PUT /api/bookings/GS-1023/final-link
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"url": "https://photos.gradstudio.test/GS-1023"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "GS-1023",
  "customer": {"id": "u-linh", "name": "Linh"},
  "package": {"id": "pk-grad-premium", "name": "Gói Tốt nghiệp Premium"},
  "shootType": "Tốt nghiệp cá nhân",
  "date": "2026-10-17",
  "status": "Đã đặt lịch",
  "paymentStatus": "Đã cọc 30%",
  "price": 1800000,
  "conversationId": …,
  "slots": [
    {"kind": "makeup", "staffId": "u-mai", "roomId": null, "start": "09:00", "end": "10:00"},
    {"kind": "shoot", "staffId": "u-tuan", "roomId": "room-b", "start": "10:00", "end": "12:00"}
  ],
  "extras": [],
  "deposit": {"percent": 30, "amount": 540000, "status": "Đã thanh toán"},
  "remaining": {"percent": 70, "amount": 1260000, "status": "Chưa thanh toán"},
  "finalLink": "https://photos.gradstudio.test/GS-1023"
}
```

## Changes

- 2026-11-30: first version.
- 2026-12-13 (PA#4): said how the money is worked out and that amounts, status and customer are refused in `POST /api/bookings`; said how the jobs follow the slots in `PATCH /api/bookings/:id`.
- 2026-12-13 (PA#4): the file works on a fresh seed: the examples under *Setup of the examples* create the agreed conversation `c-1001` that the booking examples need.
- 2026-12-15 (PA#4, slice 7): `PATCH` makes the unsent reminders again for the new times; `cancel` removes the unsent reminders.
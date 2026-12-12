# Chat

Conversations between a customer and the studio, the booking request, the proposal of a time, and the customer's agreement. Steps G3, G4, G5 (proposal) and G6 (agreement).

Roles: a `customer` sees and writes only in their own conversations. An `admin` sees and writes in all of them. Any other role gets `403 forbidden`.

How a conversation moves:

- A customer's first message creates the conversation with status `Chưa trả lời`.
- An admin's message moves `Chưa trả lời` to `Đang tư vấn`.
- A new proposal sets `Đang tư vấn`. The customer's `agreed` sets `Đã chốt lịch`. The customer's `declined` sets `Đang tư vấn` again.
- When the booking is completed (step G9) the conversation becomes `Hoàn thành`. Nobody can write in a `Hoàn thành` conversation (`409 invalid_state`).

Shapes used below:

| Shape | Fields |
|---|---|
| message | `id`, `sender` (`id`, `name`, `role`), `kind` (`text`, `request`, `proposal` or `agreement`), `text` (always a readable sentence), `payload` (an object for `request`, `proposal` and `agreement`, otherwise `null`), `sentAt` |
| booking request (in a message `payload`, and in a request body) | `shootType` (string), `preferredDate` (`YYYY-MM-DD`), `preferredTime` (`HH:MM`), `extraIds` (array of extra ids) |
| proposal | `id`, `status` (`open`, `agreed`, `declined` or `replaced`), `date`, `slots` (array of time slots, see the README), `proposedAt` |
| conversation (detail) | `id`, `customer` (`id`, `name`), `status`, `bookingId` (string or `null`), `proposal` (the latest proposal, or `null`), `messages` (array of messages, oldest first) |

## GET /api/conversations

Who may call it: customer (own conversations), admin (all of them).

Answers `200` with an array, most recently updated first. Each item: `id`, `customer` (`id`, `name`), `shootType` (string or `null`), `status`, `lastMessage` (`text`, `sentAt`, `senderName`), `updatedAt`.

| Status | When |
|---|---|
| 200 | always for these roles; `[]` when there is none |
| 401 | no token |
| 403 | the role is staff or superadmin |

The admin's list:

```http
GET /api/conversations
Authorization: Bearer {{token:thao}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

[
  {"id": "c-1001", "customer": {"id": "u-linh", "name": "Linh"}, "shootType": "Tốt nghiệp cá nhân", "status": "Đang tư vấn", "lastMessage": {"text": "Để mình kiểm tra lịch cho bạn nhé.", "sentAt": "2026-10-20T17:21:00+07:00", "senderName": "Thảo"}, "updatedAt": "2026-10-20T17:21:00+07:00"},
  {"id": "c-1002", "customer": {"id": "u-khoa", "name": "Trần Minh Khoa"}, "shootType": "Chân dung CV", "status": "Chưa trả lời", "lastMessage": {"text": "Chụp chân dung CV mất bao lâu ạ?", "sentAt": "2026-10-20T16:40:00+07:00", "senderName": "Trần Minh Khoa"}, "updatedAt": "2026-10-20T16:40:00+07:00"},
  {"id": "c-1003", "customer": {"id": "u-bao", "name": "Hồ Gia Bảo (đại diện lớp 12A3 Trường THPT Chuyên Lê Hồng Phong)"}, "shootType": "Kỷ yếu cả lớp", "status": "Đang tư vấn", "lastMessage": {"text": "Lớp mình có 42 bạn, muốn chụp kỷ yếu ngày 31/10 được không studio?", "sentAt": "2026-10-19T09:15:00+07:00", "senderName": "Hồ Gia Bảo (đại diện lớp 12A3 Trường THPT Chuyên Lê Hồng Phong)"}, "updatedAt": "2026-10-19T09:15:00+07:00"},
  {"id": "c-1004", "customer": {"id": "u-han", "name": "Lê Ngọc Hân"}, "shootType": "Tốt nghiệp nhóm nhỏ", "status": "Chưa trả lời", "lastMessage": {"text": "Chụp nhóm 4 bạn thì giá thế nào ạ?", "sentAt": "2026-10-18T20:05:00+07:00", "senderName": "Lê Ngọc Hân"}, "updatedAt": "2026-10-18T20:05:00+07:00"},
  {"id": "c-1005", "customer": {"id": "u-hoanganh", "name": "Phạm Hoàng Anh"}, "shootType": "Tốt nghiệp cá nhân", "status": "Hoàn thành", "lastMessage": {"text": "Cảm ơn studio, ảnh đẹp lắm!", "sentAt": "2026-10-12T14:30:00+07:00", "senderName": "Phạm Hoàng Anh"}, "updatedAt": "2026-10-12T14:30:00+07:00"}
]
```

A customer sees only their own:

```http
GET /api/conversations
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

[
  {"id": "c-1001", "customer": {"id": "u-linh", "name": "Linh"}, "shootType": "Tốt nghiệp cá nhân", "status": "Đang tư vấn", "lastMessage": {"text": "Để mình kiểm tra lịch cho bạn nhé.", "sentAt": "2026-10-20T17:21:00+07:00", "senderName": "Thảo"}, "updatedAt": "2026-10-20T17:21:00+07:00"}
]
```

Without a token:

```http
GET /api/conversations
```

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{"error": {"code": "unauthenticated", "message": "Bạn cần đăng nhập."}}
```

## GET /api/conversations/:id

Who may call it: the customer of that conversation, or an admin.

Answers `200` with a conversation (detail), see the shapes above.

| Status | When |
|---|---|
| 200 | found |
| 401 | no token |
| 403 | a customer asks for a conversation that is not theirs, or the role is staff or superadmin |
| 404 | no conversation with that id |

```http
GET /api/conversations/c-1001
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "id": "c-1001",
  "customer": {"id": "u-linh", "name": "Linh"},
  "status": "Đang tư vấn",
  "bookingId": null,
  "proposal": …,
  "messages": [
    {"id": "m-1", "sender": {"id": "u-linh", "name": "Linh", "role": "customer"}, "kind": "text", "text": "Gói tốt nghiệp có makeup còn lịch 24/10 lúc 09:00 không?", "payload": …, "sentAt": "2026-10-20T17:20:00+07:00"},
    {"id": "m-2", "sender": {"id": "u-thao", "name": "Thảo", "role": "admin"}, "kind": "text", "text": "Để mình kiểm tra lịch cho bạn nhé.", "payload": …, "sentAt": "2026-10-20T17:21:00+07:00"},
    …
  ]
}
```

Someone else's conversation:

```http
GET /api/conversations/c-1002
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "forbidden", "message": "Bạn không có quyền xem cuộc trò chuyện này."}}
```

A conversation that does not exist:

```http
GET /api/conversations/c-9999
Authorization: Bearer {{token:thao}}
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error": {"code": "not_found", "message": "Không tìm thấy cuộc trò chuyện."}}
```

## POST /api/conversations

Who may call it: customer. Starts a new conversation with a first message, or with a booking request, or both.

Body:

| Field | Type | Required | Limits |
|---|---|---|---|
| `message` | string | one of `message` or `request` | 1 to 1000 characters |
| `request` | object | one of `message` or `request` | a booking request (below) |
| `request.shootType` | string | yes, when `request` is sent | one of the `shootTypes` of `GET /api/services` |
| `request.preferredDate` | string | yes, when `request` is sent | `YYYY-MM-DD` |
| `request.preferredTime` | string | yes, when `request` is sent | `HH:MM`, between 08:00 and 18:00 |
| `request.extraIds` | array of strings | no | ids from `GET /api/extras` |

Answers:

| Status | When | Body |
|---|---|---|
| 201 | created | the conversation (detail), with the first message in `messages` |
| 400 | neither `message` nor `request`, or a field is wrong | error with `fields` (`message`, `request.shootType`, `request.preferredDate`, `request.preferredTime`) |
| 401 | no token | error |
| 403 | not a customer | error |

```http
POST /api/conversations
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"message": "Mình muốn hỏi thêm về gói Chân dung/CV."}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "id": "c-1006",
  "customer": {"id": "u-linh", "name": "Linh"},
  "status": "Chưa trả lời",
  "bookingId": null,
  "proposal": …,
  "messages": [
    {"id": "m-20", "sender": {"id": "u-linh", "name": "Linh", "role": "customer"}, "kind": "text", "text": "Mình muốn hỏi thêm về gói Chân dung/CV.", "payload": …, "sentAt": "2026-10-20T18:00:00+07:00"}
  ]
}
```

Nothing sent:

```http
POST /api/conversations
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "validation_failed", "message": "Dữ liệu chưa hợp lệ.", "fields": {"message": "Nhập tin nhắn hoặc gửi yêu cầu đặt lịch."}}}
```

## POST /api/conversations/:id/messages

Who may call it: the customer of that conversation, or an admin. Sends a text message, or (customer) a booking request.

Body: the same `message` and `request` fields as `POST /api/conversations`; one of them is required. When both are sent, two messages are created (the text first) and `message` in the answer is the second. Only a customer may send a `request`. An admin who sends a `request` gets `403 forbidden`, and nothing is stored.

Answers:

| Status | When | Body |
|---|---|---|
| 201 | sent | `message` (a message) and `status` (the conversation's status after this message) |
| 400 | neither `message` nor `request`, or a field is wrong | error with `fields` |
| 401 | no token | error |
| 403 | not their conversation, or the wrong role | error |
| 404 | no conversation with that id | error |
| 409 | the conversation is `Hoàn thành` | error `invalid_state` |

A customer's text:

```http
POST /api/conversations/c-1001/messages
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"message": "Mình muốn chụp thứ Bảy 24/10 lúc 09:00 ạ."}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "message": {"id": "m-21", "sender": {"id": "u-linh", "name": "Linh", "role": "customer"}, "kind": "text", "text": "Mình muốn chụp thứ Bảy 24/10 lúc 09:00 ạ.", "payload": …, "sentAt": "2026-10-20T18:05:00+07:00"},
  "status": "Đang tư vấn"
}
```

A customer's booking request (shoot type, preferred date and time, extras):

```http
POST /api/conversations/c-1001/messages
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"request": {"shootType": "Tốt nghiệp cá nhân", "preferredDate": "2026-10-24", "preferredTime": "09:00", "extraIds": ["ex-makeup"]}}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "message": {"id": "m-22", "sender": {"id": "u-linh", "name": "Linh", "role": "customer"}, "kind": "request", "text": "Yêu cầu đặt lịch: Tốt nghiệp cá nhân, 24/10/2026 lúc 09:00, thêm Makeup.", "payload": …, "sentAt": "2026-10-20T18:06:00+07:00"},
  "status": "Đang tư vấn"
}
```

An empty message:

```http
POST /api/conversations/c-1001/messages
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"message": ""}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "validation_failed", "message": "Dữ liệu chưa hợp lệ.", "fields": {"message": "Nhập tin nhắn hoặc gửi yêu cầu đặt lịch."}}}
```

The admin's reply:

```http
POST /api/conversations/c-1001/messages
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"message": "Lúc 09:00 thợ makeup Mai bận đến 12:00. Mình đề xuất lịch khác nhé."}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "message": {"id": "m-23", "sender": {"id": "u-thao", "name": "Thảo", "role": "admin"}, "kind": "text", "text": "Lúc 09:00 thợ makeup Mai bận đến 12:00. Mình đề xuất lịch khác nhé.", "payload": …, "sentAt": "2026-10-20T18:10:00+07:00"},
  "status": "Đang tư vấn"
}
```

## POST /api/conversations/:id/proposals

Who may call it: admin. Proposes a time to the customer in the conversation (step G5). The admin has usually asked `POST /api/schedule/check` first; the proposal checks the resources again.

Body:

| Field | Type | Required | Limits |
|---|---|---|---|
| `date` | string | yes | `YYYY-MM-DD` |
| `slots` | array of time slots | yes | 1 to 4 slots; every slot needs `kind` (`makeup` or `shoot`), `staffId`, `start` and `end` (`HH:MM`, `end` after `start`), and `roomId` (required for `shoot`, `null` for `makeup`) |

A new proposal makes the previous open one `replaced`.

Answers:

| Status | When | Body |
|---|---|---|
| 201 | proposed | `proposal` (a proposal, `status` `open`) and `message` (the `proposal` message that now appears in the chat) |
| 400 | a field is wrong | error with `fields` (`date`, `slots`) |
| 401 | no token | error |
| 403 | not an admin | error |
| 404 | no conversation with that id | error |
| 409 | a person or the room is busy (`schedule_clash`, the message says who and when), or the conversation already has a booking or is `Hoàn thành` (`invalid_state`) | error |

The first proposal, an afternoon time:

```http
POST /api/conversations/c-1001/proposals
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"date": "2026-10-24", "slots": [{"kind": "makeup", "staffId": "u-mai", "roomId": null, "start": "14:00", "end": "15:00"}, {"kind": "shoot", "staffId": "u-tuan", "roomId": "room-b", "start": "15:00", "end": "17:00"}]}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "proposal": {"id": "pr-1", "status": "open", "date": "2026-10-24", "slots": [{"kind": "makeup", "staffId": "u-mai", "roomId": null, "start": "14:00", "end": "15:00"}, {"kind": "shoot", "staffId": "u-tuan", "roomId": "room-b", "start": "15:00", "end": "17:00"}], "proposedAt": "2026-10-20T18:15:00+07:00"},
  "message": {"id": "m-24", "sender": {"id": "u-thao", "name": "Thảo", "role": "admin"}, "kind": "proposal", "text": "Đề xuất: makeup 14:00-15:00 với Mai, chụp 15:00-17:00 với Tuấn ở Phòng B, thứ Bảy 24/10/2026.", "payload": …, "sentAt": "2026-10-20T18:15:00+07:00"}
}
```

No slot chosen:

```http
POST /api/conversations/c-1001/proposals
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"date": "2026-10-24", "slots": []}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "validation_failed", "message": "Dữ liệu chưa hợp lệ.", "fields": {"slots": "Chọn ít nhất một khung giờ."}}}
```

A customer may not propose:

```http
POST /api/conversations/c-1001/proposals
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"date": "2026-10-24", "slots": [{"kind": "shoot", "staffId": "u-tuan", "roomId": "room-b", "start": "14:00", "end": "16:00"}]}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "forbidden", "message": "Chỉ quản lý studio mới đề xuất lịch."}}
```

## POST /api/conversations/:id/agreement

Who may call it: the customer of that conversation. Answers the open proposal: agrees or declines (step G6). Agreeing sets the conversation to `Đã chốt lịch`, after which an admin can create the booking. Declining sets it to `Đang tư vấn` and the admin proposes another time.

Body:

| Field | Type | Required | Limits |
|---|---|---|---|
| `decision` | string | yes | `agreed` or `declined` |

Answers:

| Status | When | Body |
|---|---|---|
| 200 | answered | `status` (the conversation's status now), `proposal` (the proposal with its new `status`) and `message` (the `agreement` message that now appears in the chat) |
| 400 | `decision` is missing or not one of the two | error with `fields.decision` |
| 401 | no token | error |
| 403 | not their conversation, or not a customer | error |
| 404 | no conversation with that id | error |
| 409 | there is no open proposal (`no_open_proposal`) | error |

The customer declines the afternoon proposal:

```http
POST /api/conversations/c-1001/agreement
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"decision": "declined"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "status": "Đang tư vấn",
  "proposal": {"id": "pr-1", "status": "declined", "date": "2026-10-24", "slots": [{"kind": "makeup", "staffId": "u-mai", "roomId": null, "start": "14:00", "end": "15:00"}, {"kind": "shoot", "staffId": "u-tuan", "roomId": "room-b", "start": "15:00", "end": "17:00"}], "proposedAt": "2026-10-20T18:15:00+07:00"},
  "message": {"id": "m-25", "sender": {"id": "u-linh", "name": "Linh", "role": "customer"}, "kind": "agreement", "text": "Mình chưa thể chọn khung giờ này ạ.", "payload": …, "sentAt": "2026-10-20T18:18:00+07:00"}
}
```

The studio proposes again, the time Linh agrees to below (make-up 13:00-14:00 with Mai, shoot 14:00-16:00 with Tuấn in Phòng B). It is the same endpoint as above, shown here because it only makes sense after the decline:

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
  "proposal": {"id": "pr-2", "status": "open", "date": "2026-10-24", "slots": [{"kind": "makeup", "staffId": "u-mai", "roomId": null, "start": "13:00", "end": "14:00"}, {"kind": "shoot", "staffId": "u-tuan", "roomId": "room-b", "start": "14:00", "end": "16:00"}], "proposedAt": "2026-10-20T18:20:00+07:00"},
  "message": {"id": "m-26", "sender": {"id": "u-thao", "name": "Thảo", "role": "admin"}, "kind": "proposal", "text": "Đề xuất: makeup 13:00-14:00 với Mai, chụp 14:00-16:00 với Tuấn ở Phòng B, thứ Bảy 24/10/2026.", "payload": …, "sentAt": "2026-10-20T18:20:00+07:00"}
}
```

The customer agrees to this second proposal:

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
  "proposal": {"id": "pr-2", "status": "agreed", "date": "2026-10-24", "slots": [{"kind": "makeup", "staffId": "u-mai", "roomId": null, "start": "13:00", "end": "14:00"}, {"kind": "shoot", "staffId": "u-tuan", "roomId": "room-b", "start": "14:00", "end": "16:00"}], "proposedAt": "2026-10-20T18:20:00+07:00"},
  "message": {"id": "m-27", "sender": {"id": "u-linh", "name": "Linh", "role": "customer"}, "kind": "agreement", "text": "Dạ ổn ạ, mình chọn khung giờ này nhé.", "payload": …, "sentAt": "2026-10-20T18:22:00+07:00"}
}
```

Answering again, when no proposal is open any more:

```http
POST /api/conversations/c-1001/agreement
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"decision": "agreed"}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "no_open_proposal", "message": "Chưa có đề xuất nào đang chờ bạn trả lời."}}
```

## Changes

- 2026-11-30: first version.
- 2026-11-30: said what happens when a message has both `message` and `request`, and that only a customer sends a `request`.
- 2026-12-12 (PA#4): said that an admin who sends a `request` gets `403 forbidden`.
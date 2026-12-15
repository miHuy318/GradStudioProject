# Gallery

The preview photos of a booking: the staff member adds them (step G8), the customer chooses the ones to keep, pays the remaining 70% and receives the finished photos (step G9).

Shape of a photo in the gallery (`photo`): `id`, `title`, `url`, `selected` (true when the customer chose it). The `url` of a photo that came with the seed is a path under `/samples/` (a picture of the web site). The `url` of an uploaded photo is the API path of its file, `/api/bookings/:id/previews/:photoId/file`, which needs the same sign-in as the gallery (see below).

The server stores each uploaded file in a folder (`UPLOAD_DIR`) under a name it makes up; the name the user gave is kept only as the photo's `title`.

## Setup of the examples

This file works on a fresh seed. The three examples below create the booking `GS-1024`, which has no previews and no payment (the same requests as in `03-chat.md` and `05-bookings.md`). `GS-1023` comes with the seed: its deposit is paid and it has six previews.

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

## GET /api/bookings/:id/photos

Who may call it: the customer of that booking, a staff member who has a job on it, or an admin.

Answers `200` with an object:

| Field | Type | Meaning |
|---|---|---|
| `bookingId` | string | the booking |
| `maxPhotos` | number | how many photos the customer may choose (the package's `maxPhotos`) |
| `photos` | array | the previews, as `photo`; `[]` when none were added yet |

| Status | When |
|---|---|
| 200 | found |
| 401 | no token |
| 403 | a customer who is not the booking's customer, a staff member with no job on it, or a superadmin (`Bạn không có quyền xem ảnh của booking này.`) |
| 404 | no such booking |

```http
GET /api/bookings/GS-1023/photos
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "bookingId": "GS-1023",
  "maxPhotos": 30,
  "photos": [
    {"id": "ph-1", "title": "Xem trước 1", "url": "/samples/preview-01.svg", "selected": false},
    {"id": "ph-2", "title": "Xem trước 2", "url": "/samples/preview-02.svg", "selected": false},
    {"id": "ph-3", "title": "Xem trước 3", "url": "/samples/preview-03.svg", "selected": false},
    {"id": "ph-4", "title": "Xem trước 4", "url": "/samples/preview-04.svg", "selected": false},
    {"id": "ph-5", "title": "Xem trước 5", "url": "/samples/preview-05.svg", "selected": false},
    {"id": "ph-6", "title": "Xem trước 6", "url": "/samples/preview-06.svg", "selected": false},
    {"id": "ph-7", "title": "xem-truoc-7.png", "url": "/api/bookings/GS-1023/previews/ph-7/file", "selected": false}
  ]
}
```

A booking with no previews yet:

```http
GET /api/bookings/GS-1024/photos
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"bookingId": "GS-1024", "maxPhotos": 30, "photos": []}
```

```http
GET /api/bookings/GS-9999/photos
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error": {"code": "not_found", "message": "Không tìm thấy booking."}}
```

## POST /api/bookings/:id/previews

Who may call it: a staff member who has a job on this booking. Adds one preview photo. The body is `multipart/form-data` with one file in the field `file`.

Limits (decision D5): the file is a JPEG or a PNG and at most 2 MB. The server decides the type from the first bytes of the file, not from its name or from the `Content-Type` the client declares, and it refuses a file that is not a JPEG or a PNG. A refused file is not stored. A booking that is `Hoàn thành` takes no more previews (a cancelled booking has no jobs left, so its staff are refused with 403).

| Status | When | Body |
|---|---|---|
| 201 | added | `photo` (as above, `selected` false) and `count` (how many previews the booking has now) |
| 400 | no file, wrong type, or too large | error with `fields.file` |
| 401 | no token | error |
| 403 | not staff with a job on this booking | error |
| 404 | no such booking | error |
| 409 | `invalid_state` (the booking is `Hoàn thành`) | error |

A good file (the stand-in the checker sends starts with the PNG signature, which is what the server looks at):

```sh
curl -i http://localhost:3001/api/bookings/GS-1023/previews \
  -H "Authorization: Bearer {{token:tuan}}" \
  -F "file=@{{file:xem-truoc-7.png:300KB}};type=image/png"
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"photo": {"id": "ph-7", "title": "xem-truoc-7.png", "url": "/api/bookings/GS-1023/previews/ph-7/file", "selected": false}, "count": 7}
```

A text file:

```sh
curl -i http://localhost:3001/api/bookings/GS-1023/previews \
  -H "Authorization: Bearer {{token:tuan}}" \
  -F "file=@{{file:ghi-chu.txt:1KB}};type=text/plain"
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "validation_failed", "message": "Dữ liệu chưa hợp lệ.", "fields": {"file": "Chỉ nhận ảnh JPEG hoặc PNG."}}}
```

A missing file, or a body that is not `multipart/form-data`, is also 400 with `fields.file` ("Chọn một ảnh."). A file that is too large:

```sh
curl -i http://localhost:3001/api/bookings/GS-1023/previews \
  -H "Authorization: Bearer {{token:tuan}}" \
  -F "file=@{{file:anh-lon.png:3MB}};type=image/png"
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "validation_failed", "message": "Dữ liệu chưa hợp lệ.", "fields": {"file": "Ảnh tối đa 2 MB."}}}
```

An admin does not upload:

```sh
curl -i http://localhost:3001/api/bookings/GS-1023/previews \
  -H "Authorization: Bearer {{token:thao}}" \
  -F "file=@{{file:xem-truoc-8.png:300KB}};type=image/png"
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "forbidden", "message": "Chỉ nhân viên được giao mới thêm ảnh xem trước."}}
```

## GET /api/bookings/:id/previews/:photoId/file

Who may call it: the same people as `GET /api/bookings/:id/photos` (the customer of that booking, a staff member who has a job on it, an admin). A photo file is private: without a token it is not served.

Answers `200` with the bytes of the photo and an image `Content-Type` (`image/jpeg` or `image/png`, decided by the server when the file was stored, never `text/html`), with `X-Content-Type-Options: nosniff`.

| Status | When |
|---|---|
| 200 | found |
| 401 | no token |
| 403 | another customer, a staff member with no job on the booking, or a superadmin |
| 404 | no such booking, or no such uploaded photo (the photos that came with the seed have no file here: their `url` is under `/samples/`) |

```http
GET /api/bookings/GS-1023/previews/ph-7/file
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
Content-Type: image/png
```

Another customer:

```http
GET /api/bookings/GS-1023/previews/ph-7/file
Authorization: Bearer {{token:customer2}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "forbidden", "message": "Bạn không có quyền xem ảnh của booking này."}}
```

No token:

```http
GET /api/bookings/GS-1023/previews/ph-7/file
```

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{"error": {"code": "unauthenticated", "message": "Bạn cần đăng nhập."}}
```

## PUT /api/bookings/:id/selection

Who may call it: customer (their own booking). Replaces the customer's choice with the list given.

Body:

| Field | Type | Required | Limits |
|---|---|---|---|
| `photoIds` | array of strings | yes | ids of previews of this booking, no repeats, at most `maxPhotos` (30); `[]` clears the choice |

| Status | When | Body |
|---|---|---|
| 200 | saved | `bookingId`, `maxPhotos`, `selectedCount`, `photos` (as in `GET /api/bookings/:id/photos`) |
| 400 | `photoIds` is missing, has more than `maxPhotos`, repeats an id, or has an id that is not a preview of this booking | error with `fields.photoIds` |
| 401, 403, 404 | no token, not theirs, no such booking | error |
| 409 | `invalid_state` (the booking is `Đã hủy` or `Hoàn thành`) | error |

An id that is not a preview of this booking:

```http
PUT /api/bookings/GS-1023/selection
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"photoIds": ["ph-1", "ph-99"]}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "validation_failed", "message": "Dữ liệu chưa hợp lệ.", "fields": {"photoIds": "Có ảnh không thuộc booking này."}}}
```

Three photos chosen:

```http
PUT /api/bookings/GS-1023/selection
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"photoIds": ["ph-1", "ph-2", "ph-3"]}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "bookingId": "GS-1023",
  "maxPhotos": 30,
  "selectedCount": 3,
  "photos": [
    {"id": "ph-1", "title": "Xem trước 1", "url": "/samples/preview-01.svg", "selected": true},
    {"id": "ph-2", "title": "Xem trước 2", "url": "/samples/preview-02.svg", "selected": true},
    {"id": "ph-3", "title": "Xem trước 3", "url": "/samples/preview-03.svg", "selected": true},
    {"id": "ph-4", "title": "Xem trước 4", "url": "/samples/preview-04.svg", "selected": false},
    {"id": "ph-5", "title": "Xem trước 5", "url": "/samples/preview-05.svg", "selected": false},
    {"id": "ph-6", "title": "Xem trước 6", "url": "/samples/preview-06.svg", "selected": false},
    {"id": "ph-7", "title": "xem-truoc-7.png", "url": "/api/bookings/GS-1023/previews/ph-7/file", "selected": false}
  ]
}
```

## POST /api/bookings/:id/receive

Who may call it: customer (their own booking). The **Nhận ảnh** button. No body.

It needs all of these: the booking is `Đã đặt lịch`; the remaining 70% is paid; the admin has added the final link; the customer has chosen at least one photo. Then the booking becomes `Hoàn thành` and, if it has a conversation, so does the conversation.

| Status | When | Body |
|---|---|---|
| 200 | received | `status` (`Hoàn thành`) and `finalLink` (the address of the finished photos) |
| 401 | no token | error |
| 403 | not a customer, or not the booking's customer (`Chỉ khách hàng của booking mới nhận ảnh.`) | error |
| 404 | no such booking | error |
| 409 | `invalid_state`: the booking is not `Đã đặt lịch` (waiting for the deposit, cancelled or already received), or one of the other three things is missing; the message names what is missing | error |

GS-1024 is still waiting for its deposit:

```http
POST /api/bookings/GS-1024/receive
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "invalid_state", "message": "Booking này chưa thể nhận ảnh."}}
```

GS-1023 has its deposit paid and the three photos chosen above, but not the remaining 70% and no final link yet:

```http
POST /api/bookings/GS-1023/receive
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "invalid_state", "message": "Chưa thể nhận ảnh: còn thiếu thanh toán phần còn lại, studio gửi liên kết ảnh."}}
```

The success cannot be shown as an example here: paying the remaining 70% needs a result signed by the payment gateway (`06-payments.md`), so it is not available on a fresh seed. After the remaining 70% is paid, the final link is added and a photo is chosen, the answer is (not sent by the checker; tested in `server/test/gallery.test.js`):

```json
{"status": "Hoàn thành", "finalLink": "https://photos.gradstudio.test/GS-1023"}
```

## Changes

- 2026-11-30: first version.
- 2026-12-15 (PA#4): `GET /api/bookings/:id/photos`, `PUT /api/bookings/:id/selection` and `POST /api/bookings/:id/receive` are served by the real back end. The file works on a fresh seed (*Setup of the examples* creates `GS-1024`). The success of `receive` is shown as a note, because only the gateway can produce the payment it needs. `receive` answers 409 with a message that names what is missing. Uploading previews stays as in the prototype until slice 6.
- 2026-12-15 (PA#4, slice 6): uploads are real. `POST /api/bookings/:id/previews` checks the first bytes (JPEG or PNG) and the size (2 MB), stores the file under a name the server makes up, and refuses anything else without storing it. `url` of an uploaded photo is `/api/bookings/:id/previews/:photoId/file`; new endpoint `GET /api/bookings/:id/previews/:photoId/file` (private, 200 image bytes, 401/403/404). A booking that is `Hoàn thành` answers 409; a cancelled one has no jobs, so its staff get 403.
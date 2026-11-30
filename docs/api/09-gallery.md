# Gallery

The preview photos of a booking: the staff member adds them (step G8), the customer chooses the ones to keep, pays the remaining 70% and receives the finished photos (step G9).

Shape of a photo in the gallery (`photo`): `id`, `title`, `url` (a local path under `/samples/`), `selected` (true when the customer chose it).

This prototype keeps the name, type and size of an uploaded file, not its content: the server shows a stand-in picture from `/samples/` for each upload. Real storage comes with the real server (PA#4).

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
| 403 | a customer who is not the booking's customer, a staff member with no job on it, or a superadmin |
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
    {"id": "ph-6", "title": "Xem trước 6", "url": "/samples/preview-06.svg", "selected": false}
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

Limits (decision D5): the file is a JPEG or a PNG (`image/jpeg` or `image/png`) and at most 2 MB. A booking is `Đã hủy` or `Hoàn thành`: no more previews.

| Status | When | Body |
|---|---|---|
| 201 | added | `photo` (as above, `selected` false) and `count` (how many previews the booking has now) |
| 400 | no file, wrong type, or too large | error with `fields.file` |
| 401 | no token | error |
| 403 | not staff with a job on this booking | error |
| 404 | no such booking | error |
| 409 | `invalid_state` (the booking is `Đã hủy` or `Hoàn thành`) | error |

A good file:

```sh
curl -i http://localhost:3001/api/bookings/GS-1023/previews \
  -H "Authorization: Bearer {{token:tuan}}" \
  -F "file=@{{file:xem-truoc-7.png:300KB}};type=image/png"
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"photo": {"id": "ph-7", "title": "xem-truoc-7.png", "url": "/samples/preview-01.svg", "selected": false}, "count": 7}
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

A file that is too large:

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
    {"id": "ph-7", "title": "xem-truoc-7.png", "url": "/samples/preview-01.svg", "selected": false}
  ]
}
```

## POST /api/bookings/:id/receive

Who may call it: customer (their own booking). The **Nhận ảnh** button. No body.

It needs all of these: the booking is `Đã đặt lịch`; the remaining 70% is paid; the admin has added the final link; the customer has chosen at least one photo. Then the booking becomes `Hoàn thành` and, if it has a conversation, so does the conversation.

| Status | When | Body |
|---|---|---|
| 200 | received | `status` (`Hoàn thành`) and `finalLink` (the address of the finished photos) |
| 401, 403, 404 | no token, not theirs, no such booking | error |
| 409 | `invalid_state`; the message says which of the four things is missing | error |

GS-1024 has no payment of the remaining 70%, no final link and no previews:

```http
POST /api/bookings/GS-1024/receive
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "invalid_state", "message": "Chưa thể nhận ảnh: còn thiếu thanh toán phần còn lại, chọn ít nhất một ảnh, studio gửi liên kết ảnh."}}
```

GS-1023 has all four:

```http
POST /api/bookings/GS-1023/receive
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"status": "Hoàn thành", "finalLink": "https://photos.gradstudio.test/GS-1023"}
```

## Changes

- 2026-11-30: first version.
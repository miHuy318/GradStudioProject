# Catalogue

What the studio sells: services, packages, extras, sample photos and reviews. All five endpoints are public (no token), and each is a separate request so a screen can show loading, error and empty for each part. A list with no items is `[]`.

Sample photo `url` values are paths of local files that the client serves (`/samples/...`); they never point to another site. They are illustrations, not photos of real people.

## GET /api/services

Who may call it: anyone.

Answers `200` with an array of services:

| Field | Type | Meaning |
|---|---|---|
| `id` | string | `sv-yearbook`, `sv-graduation`, `sv-portrait` |
| `name` | string | `Kỷ yếu lớp`, `Tốt nghiệp`, `Chân dung/CV` |
| `description` | string | one sentence |
| `fromPrice` | number | the lowest price, in VND |
| `priceUnit` | string | `person` (per person) or `package` |
| `shootTypes` | array of strings | the shoot types a customer can ask for, used by the booking request form |

```http
GET /api/services
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

[
  {"id": "sv-yearbook", "name": "Kỷ yếu lớp", "description": "Chụp cả lớp, nhóm bạn thân và từng bạn.", "fromPrice": 350000, "priceUnit": "person", "shootTypes": ["Kỷ yếu cả lớp", "Kỷ yếu nhóm bạn thân"]},
  {"id": "sv-graduation", "name": "Tốt nghiệp", "description": "Chụp cá nhân hoặc nhóm nhỏ, có thể thêm makeup và thuê trang phục.", "fromPrice": 1800000, "priceUnit": "package", "shootTypes": ["Tốt nghiệp cá nhân", "Tốt nghiệp nhóm nhỏ"]},
  {"id": "sv-portrait", "name": "Chân dung/CV", "description": "Ảnh chân dung nhanh gọn cho hồ sơ xin việc.", "fromPrice": 690000, "priceUnit": "package", "shootTypes": ["Chân dung CV"]}
]
```

## GET /api/packages

Who may call it: anyone.

Query: `serviceId` (optional): only the packages of that service. An unknown `serviceId` gives `[]`.

Answers `200` with an array of packages:

| Field | Type | Meaning |
|---|---|---|
| `id` | string | for example `pk-grad-premium` |
| `serviceId` | string | the service it belongs to |
| `name` | string | for example `Gói Tốt nghiệp Premium` |
| `description` | string | one sentence |
| `durationHours` | number | length of the shoot |
| `maxPhotos` | number | how many edited photos the customer may choose |
| `price` | number | in VND |
| `priceUnit` | string | `person` or `package` |
| `includes` | array of strings | what the price covers |

```http
GET /api/packages?serviceId=sv-graduation
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

[
  {"id": "pk-grad-premium", "serviceId": "sv-graduation", "name": "Gói Tốt nghiệp Premium", "description": "Chụp cá nhân có makeup, 2 giờ.", "durationHours": 2, "maxPhotos": 30, "price": 1800000, "priceUnit": "package", "includes": ["Makeup", "2 giờ chụp", "30 ảnh chỉnh"]},
  {"id": "pk-grad-family", "serviceId": "sv-graduation", "name": "Gói Tốt nghiệp Gia đình", "description": "Chụp cùng gia đình, 3 giờ.", "durationHours": 3, "maxPhotos": 50, "price": 2600000, "priceUnit": "package", "includes": ["Makeup", "3 giờ chụp", "50 ảnh chỉnh"]}
]
```

## GET /api/extras

Who may call it: anyone. Extras the customer can add to a booking request (make-up, costume rental).

Answers `200` with an array of extras: `id` (string), `name` (string), `description` (string), `price` (number, VND).

```http
GET /api/extras
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

[
  {"id": "ex-makeup", "name": "Makeup", "description": "Trang điểm 60 phút trước giờ chụp.", "price": 400000},
  {"id": "ex-costume", "name": "Thuê áo cử nhân", "description": "Áo và mũ cử nhân cho buổi chụp.", "price": 150000}
]
```

## GET /api/photos

Who may call it: anyone.

Query: `serviceId` (optional): only the sample photos of that service.

Answers `200` with an array of sample photos: `id` (string), `serviceId` (string), `title` (string, also used as the picture's alternative text), `url` (string, a local path under `/samples/`).

```http
GET /api/photos?serviceId=sv-graduation
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

[
  {"id": "sp-grad-01", "serviceId": "sv-graduation", "title": "Chân dung áo cử nhân", "url": "/samples/graduation-01.svg"},
  {"id": "sp-grad-02", "serviceId": "sv-graduation", "title": "Mũ cử nhân tung lên", "url": "/samples/graduation-02.svg"}
]
```

## GET /api/reviews

Who may call it: anyone.

Query: `serviceId` (optional): only the reviews of that service.

Answers `200` with an array of reviews: `id` (string), `serviceId` (string), `author` (string), `rating` (number, 1 to 5), `text` (string), `date` (string, `YYYY-MM-DD`).

```http
GET /api/reviews?serviceId=sv-graduation
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

[
  {"id": "rv-01", "serviceId": "sv-graduation", "author": "Phạm Hoàng Anh", "rating": 5, "text": "Ảnh đẹp, studio nhiệt tình.", "date": "2026-10-12"},
  {"id": "rv-02", "serviceId": "sv-graduation", "author": "Lê Ngọc Hân", "rating": 4, "text": "Makeup tự nhiên, nhận ảnh đúng hẹn.", "date": "2026-10-03"}
]
```

## Changes

- 2026-11-30: first version.
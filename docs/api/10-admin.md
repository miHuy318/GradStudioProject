# Admin (superadmin only)

The superadmin creates admin accounts and sets the studio's settings (step G11). Every endpoint here answers `403` to any other role, and `401` without a token.

## GET /api/admins

Who may call it: superadmin. Answers `200` with an array of admin accounts, oldest first: `id`, `name`, `email`, `createdAt` (timestamp with offset). `[]` when there is none.

```http
GET /api/admins
Authorization: Bearer {{token:superadmin}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

[
  {"id": "u-thao", "name": "Thảo", "email": "thao@gradstudio.test", "createdAt": "2026-09-01T09:00:00+07:00"}
]
```

An admin may not list admins:

```http
GET /api/admins
Authorization: Bearer {{token:thao}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "forbidden", "message": "Chỉ superadmin mới quản lý tài khoản admin."}}
```

## POST /api/admins

Who may call it: superadmin. Creates an admin account that can sign in at once.

Body:

| Field | Type | Required | Limits |
|---|---|---|---|
| `name` | string | yes | 1 to 100 characters |
| `email` | string | yes | e-mail format, up to 254 characters, not used by another account |
| `password` | string | yes | 8 to 100 characters |

| Status | When | Body |
|---|---|---|
| 201 | created | the account: `id`, `name`, `email`, `createdAt` (never the password). The role is always `admin`; the `id` is made from the name, for example `u-hanh` |
| 400 | a field is wrong, or the body has a field that is not in the table (such as `role`) | error with `fields` (`name`, `email`, `password`) |
| 401, 403 | no token, not a superadmin | error |
| 409 | `already_exists` (the e-mail is used) | error |

Everything empty:

```http
POST /api/admins
Authorization: Bearer {{token:superadmin}}
Content-Type: application/json

{"name": "", "email": "", "password": ""}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "validation_failed", "message": "Dữ liệu chưa hợp lệ.", "fields": {"name": "Nhập họ tên.", "email": "Nhập e-mail.", "password": "Nhập mật khẩu từ 8 ký tự."}}}
```

A new admin:

```http
POST /api/admins
Authorization: Bearer {{token:superadmin}}
Content-Type: application/json

{"name": "Hạnh", "email": "hanh@gradstudio.test", "password": "hanh-demo-1"}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"id": "u-hanh", "name": "Hạnh", "email": "hanh@gradstudio.test", "createdAt": "2026-10-20T18:30:00+07:00"}
```

The same e-mail again:

```http
POST /api/admins
Authorization: Bearer {{token:superadmin}}
Content-Type: application/json

{"name": "Hạnh", "email": "hanh@gradstudio.test", "password": "hanh-demo-1"}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "already_exists", "message": "E-mail này đã có tài khoản."}}
```

## GET /api/settings

Who may call it: superadmin. Answers `200` with the settings:

| Field | Type | Meaning |
|---|---|---|
| `openingHours` | object | `open` and `close` (`HH:MM`): the clash check refuses slots outside them |
| `reminderLeadHours` | number | how many hours before the start of each slot of a booking its reminder goes out (1 to 168); it counts for the reminders made after the change |

```http
GET /api/settings
Authorization: Bearer {{token:superadmin}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"openingHours": {"open": "08:00", "close": "18:00"}, "reminderLeadHours": 24}
```

## PUT /api/settings

Who may call it: superadmin. Replaces the settings. Both fields are required.

| Status | When | Body |
|---|---|---|
| 200 | saved | the settings, as in `GET /api/settings` |
| 400 | a field is wrong: a time that is not `HH:MM`, `close` not after `open`, `reminderLeadHours` not a whole number from 1 to 168 | error with `fields` (`openingHours.open`, `openingHours.close`, `reminderLeadHours`) |
| 401, 403 | no token, not a superadmin | error |

Closing before opening:

```http
PUT /api/settings
Authorization: Bearer {{token:superadmin}}
Content-Type: application/json

{"openingHours": {"open": "18:00", "close": "08:00"}, "reminderLeadHours": 24}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "validation_failed", "message": "Dữ liệu chưa hợp lệ.", "fields": {"openingHours.close": "Giờ đóng cửa phải sau giờ mở cửa."}}}
```

Reminders 48 hours ahead, open until 19:00:

```http
PUT /api/settings
Authorization: Bearer {{token:superadmin}}
Content-Type: application/json

{"openingHours": {"open": "08:00", "close": "19:00"}, "reminderLeadHours": 48}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"openingHours": {"open": "08:00", "close": "19:00"}, "reminderLeadHours": 48}
```

## Changes

- 2026-11-30: first version.
- 2026-12-15 (PA#4, slice 7): the file works on a fresh seed (it starts from the seed's one admin, Thảo) and is served by the real back end. The password is stored hashed; the e-mail is compared without regard to case; a body field `role` is refused with 400.
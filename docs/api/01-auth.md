# Auth

Sign in with a demo account and ask who is signed in. Demo accounts are listed in `FRONTEND.md`. Signing out has no endpoint: the client forgets the token.

## POST /api/auth/login

Who may call it: anyone (no token).

Body:

| Field | Type | Required | Limits |
|---|---|---|---|
| `email` | string | yes | e-mail format, up to 254 characters |
| `password` | string | yes | 1 to 100 characters |

Answers:

| Status | When | Body |
|---|---|---|
| 200 | signed in | `token` (string, keep it and send it as `Authorization: Bearer <token>`) and `user` (`id`, `name`, `role`) |
| 400 | a field is empty or not an e-mail | error with `fields.email` and/or `fields.password` |
| 401 | the e-mail and password do not match an account | error `invalid_credentials` |

Examples:

```http
POST /api/auth/login
Content-Type: application/json

{"email": "linh@gradstudio.test", "password": "linh-demo"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"token": "…", "user": {"id": "u-linh", "name": "Linh", "role": "customer"}}
```

A wrong password:

```http
POST /api/auth/login
Content-Type: application/json

{"email": "linh@gradstudio.test", "password": "not-the-password"}
```

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{"error": {"code": "invalid_credentials", "message": "E-mail hoặc mật khẩu chưa đúng."}}
```

Both fields empty:

```http
POST /api/auth/login
Content-Type: application/json

{"email": "", "password": ""}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "validation_failed", "message": "Dữ liệu chưa hợp lệ.", "fields": {"email": "Nhập e-mail.", "password": "Nhập mật khẩu."}}}
```

## GET /api/auth/me

Who may call it: any signed-in user. The client calls it after a reload or a direct open, to turn the token it kept back into a user.

Answers:

| Status | When | Body |
|---|---|---|
| 200 | the token is known | `user` (`id`, `name`, `role`) |
| 401 | no token, or an unknown token | error `unauthenticated` |

Examples:

```http
GET /api/auth/me
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"user": {"id": "u-linh", "name": "Linh", "role": "customer"}}
```

A token the API does not know:

```http
GET /api/auth/me
Authorization: Bearer not-a-token
```

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{"error": {"code": "unauthenticated", "message": "Bạn cần đăng nhập."}}
```

## Changes

- 2026-11-30: first version.
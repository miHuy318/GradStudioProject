# Auth

Sign in with a demo account and ask who is signed in. Demo accounts are listed in `BACKEND.md` (the PA#3 ones are also in `FRONTEND.md`). Signing out has no endpoint: the client forgets the token.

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
| 200 | signed in | `token` (a JWT, see the README; keep it and send it as `Authorization: Bearer <token>`) and `user` (`id`, `name`, `role`) |
| 400 | a field is empty, not a string or not an e-mail; or a field that is not in the table is sent (for example `role`) | error with `fields.<name>` for each wrong field |
| 401 | the e-mail and password do not match an account. An unknown e-mail and a wrong password get the same answer | error `invalid_credentials` |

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

A field the contract does not list, here `role`, is refused and the role stays the account's:

```http
POST /api/auth/login
Content-Type: application/json

{"email": "linh@gradstudio.test", "password": "linh-demo", "role": "admin"}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "validation_failed", "message": "Dữ liệu chưa hợp lệ.", "fields": {"role": "Trường này không được dùng."}}}
```

Broken JSON:

```http
POST /api/auth/login
Content-Type: application/json

{"email": "linh@gradstudio.test", "pass
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "validation_failed", "message": "Dữ liệu chưa hợp lệ.", "fields": {"body": "Nội dung gửi lên không phải JSON hợp lệ."}}}
```

## GET /api/auth/me

Who may call it: any signed-in user. The client calls it after a reload or a direct open, to turn the token it kept back into a user.

Answers:

| Status | When | Body |
|---|---|---|
| 200 | the token is known | `user` (`id`, `name`, `role`) |
| 401 | no token, or a token the server refuses (malformed, wrong signature, `alg: none`, expired, edited payload) | error `unauthenticated` |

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

A request with no token at all:

```http
GET /api/auth/me
```

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{"error": {"code": "unauthenticated", "message": "Bạn cần đăng nhập."}}
```

## Changes

- 2026-11-30: first version.
- 2026-12-11 (PA#4): the token is a JWT; an unknown e-mail and a wrong password get the same answer; a field not in the body table, and broken JSON, answer `400` (two examples added); a request with no token (one example added).
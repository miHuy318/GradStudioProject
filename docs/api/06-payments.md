# Payments

The test payment of the 30% deposit (step G7) and of the remaining 70% (step G9). There is no real payment: the customer is sent to the page `/pay/<payment id>` of the app, which offers a successful and a failed payment and reports the outcome here.

Shape of a payment (`payment`): `id`, `bookingId`, `kind` (`deposit` or `remaining`), `amount` (VND), `status` (`pending`, `succeeded` or `failed`), `redirectUrl` (the app page of this payment, `/pay/<id>`).

Only the customer of the booking may use these endpoints. Any other role gets `403`.

## POST /api/bookings/:id/payments

Who may call it: customer (their own booking). Starts a payment.

Body:

| Field | Type | Required | Limits |
|---|---|---|---|
| `kind` | string | yes | `deposit` or `remaining` |

Rules: a `deposit` needs the booking to be `Chờ cọc 30%`. A `remaining` needs the booking to be `Đã đặt lịch` with the deposit paid and the remaining not paid yet. The amount is the booking's `deposit.amount` or `remaining.amount`.

| Status | When | Body |
|---|---|---|
| 201 | started | `payment`, `status` `pending` |
| 400 | `kind` is missing or not one of the two | error with `fields.kind` |
| 401 | no token | error |
| 403 | not the customer of this booking, or not a customer | error |
| 404 | no such booking | error |
| 409 | `invalid_state` (the booking is not in the state the `kind` needs) | error |

The deposit of GS-1024 (540.000 đ):

```http
POST /api/bookings/GS-1024/payments
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"kind": "deposit"}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"id": "p-3001", "bookingId": "GS-1024", "kind": "deposit", "amount": 540000, "status": "pending", "redirectUrl": "/pay/p-3001"}
```

## GET /api/payments/:id

Who may call it: customer (the payment's booking is theirs). The payment page calls it to show what is being paid.

| Status | When | Body |
|---|---|---|
| 200 | found | `payment` |
| 401, 403 | no token, not theirs | error |
| 404 | no such payment | error |

```http
GET /api/payments/p-3001
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"id": "p-3001", "bookingId": "GS-1024", "kind": "deposit", "amount": 540000, "status": "pending", "redirectUrl": "/pay/p-3001"}
```

```http
GET /api/payments/p-9999
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error": {"code": "not_found", "message": "Không tìm thấy giao dịch."}}
```

## POST /api/payments/:id/result

Who may call it: customer (the payment's booking is theirs). Reports the outcome of the test payment.

Body:

| Field | Type | Required | Limits |
|---|---|---|---|
| `outcome` | string | yes | `success` or `failure` |

What happens:

- `failure`: the payment becomes `failed`. The booking does not change: it stays `Chờ cọc 30%` (deposit) and the time is not held. The customer may start a new payment.
- `success` of a `deposit`: the schedule is checked again. If it is still free, the payment becomes `succeeded`, the deposit becomes `Đã thanh toán`, `paymentStatus` becomes `Đã cọc 30%` and the booking becomes `Đã đặt lịch`: from now on the time is held. If a person or the room has become busy meanwhile, the answer is `409 schedule_clash`, the payment becomes `failed` and nothing else changes.
- `success` of a `remaining`: the payment becomes `succeeded`, the remaining becomes `Đã thanh toán`, `paymentStatus` becomes `Đã thanh toán đủ`. The booking stays `Đã đặt lịch` until the customer receives the photos (`POST /api/bookings/:id/receive`).

| Status | When | Body |
|---|---|---|
| 200 | the outcome was recorded | `payment` (with its new `status`) and `booking` (`id`, `status`, `paymentStatus`) |
| 400 | `outcome` is missing or not one of the two | error with `fields.outcome` |
| 401, 403, 404 | no token, not theirs, no such payment | error |
| 409 | `invalid_state` (the payment is not `pending` any more), `schedule_clash` (see above) | error |

The first try fails:

```http
POST /api/payments/p-3001/result
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"outcome": "failure"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "payment": {"id": "p-3001", "bookingId": "GS-1024", "kind": "deposit", "amount": 540000, "status": "failed", "redirectUrl": "/pay/p-3001"},
  "booking": {"id": "GS-1024", "status": "Chờ cọc 30%", "paymentStatus": "Chưa cọc"}
}
```

A payment that is already decided cannot be decided again:

```http
POST /api/payments/p-3001/result
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"outcome": "success"}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "invalid_state", "message": "Giao dịch này đã có kết quả."}}
```

A wrong value:

```http
POST /api/payments/p-3001/result
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"outcome": "maybe"}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "validation_failed", "message": "Dữ liệu chưa hợp lệ.", "fields": {"outcome": "Chọn thanh toán thành công hoặc thất bại."}}}
```

A new try (the retry button on the app), and this one succeeds:

```http
POST /api/bookings/GS-1024/payments
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"kind": "deposit"}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"id": "p-3002", "bookingId": "GS-1024", "kind": "deposit", "amount": 540000, "status": "pending", "redirectUrl": "/pay/p-3002"}
```

```http
POST /api/payments/p-3002/result
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"outcome": "success"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "payment": {"id": "p-3002", "bookingId": "GS-1024", "kind": "deposit", "amount": 540000, "status": "succeeded", "redirectUrl": "/pay/p-3002"},
  "booking": {"id": "GS-1024", "status": "Đã đặt lịch", "paymentStatus": "Đã cọc 30%"}
}
```

The deposit is paid, so another deposit is refused:

```http
POST /api/bookings/GS-1024/payments
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"kind": "deposit"}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "invalid_state", "message": "Booking này đã thanh toán cọc."}}
```

A kind that does not exist:

```http
POST /api/bookings/GS-1023/payments
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"kind": "all"}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "validation_failed", "message": "Dữ liệu chưa hợp lệ.", "fields": {"kind": "Chọn cọc 30% hoặc thanh toán phần còn lại."}}}
```

An admin may not pay for a customer:

```http
POST /api/bookings/GS-1023/payments
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"kind": "remaining"}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "forbidden", "message": "Chỉ khách hàng của booking mới thanh toán được."}}
```

The remaining 70% of GS-1023 (1.260.000 đ), the deposit of which is already paid:

```http
POST /api/bookings/GS-1023/payments
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"kind": "remaining"}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"id": "p-3003", "bookingId": "GS-1023", "kind": "remaining", "amount": 1260000, "status": "pending", "redirectUrl": "/pay/p-3003"}
```

```http
POST /api/payments/p-3003/result
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"outcome": "success"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "payment": {"id": "p-3003", "bookingId": "GS-1023", "kind": "remaining", "amount": 1260000, "status": "succeeded", "redirectUrl": "/pay/p-3003"},
  "booking": {"id": "GS-1023", "status": "Đã đặt lịch", "paymentStatus": "Đã thanh toán đủ"}
}
```

## Changes

- 2026-11-30: first version.
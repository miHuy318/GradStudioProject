# Payments

The payment of the 30% deposit (step G7) and of the remaining 70% (step G9), through the **VNPay sandbox**.

How a payment goes:

1. The customer starts it here: `POST /api/bookings/:id/payments`. The server makes a `pending` payment and answers with `redirectUrl`, the address of the VNPay payment page. The server signed that address (HMAC-SHA512 with the gateway secret from its settings), so the amount in it is the booking's, not one the browser chose.
2. The browser goes to `redirectUrl` and the customer pays, or cancels, on the VNPay page.
3. VNPay sends the customer back to the app's page `/thanh-toan/ket-qua`, with the result in the query string (`vnp_ResponseCode`, `vnp_TxnRef`, `vnp_Amount`, `vnp_SecureHash`, and others). The page sends that whole query string, unchanged, to `POST /api/payments/result`.
4. The server **checks the signature** of the query string with the gateway secret, checks that it is for this gateway, the right amount and a payment that exists, and only then records the result. A result that is not signed by the gateway changes nothing.

Shape of a payment (`payment`): `id`, `bookingId`, `kind` (`deposit` or `remaining`), `amount` (VND), `status` (`pending`, `succeeded` or `failed`), `redirectUrl` (the signed VNPay address while the payment is `pending`; `null` once it has a result).

Only the customer of the booking may use these endpoints. Any other role gets `403`. When the server has no gateway settings (`VNP_TMN_CODE`, `VNP_HASH_SECRET`, `VNP_URL`, `VNP_RETURN_URL`), `POST /api/bookings/:id/payments` and `POST /api/payments/result` answer `503 payments_unavailable`.

## Setup of the examples

This file works on a fresh seed. The three examples below create the booking `GS-1024` that the payment examples use (the same requests as in `03-chat.md` and `05-bookings.md`).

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

## POST /api/bookings/:id/payments

Who may call it: customer (their own booking). Starts a payment.

Body:

| Field | Type | Required | Limits |
|---|---|---|---|
| `kind` | string | yes | `deposit` or `remaining` |

The amount is never sent: it is the booking's `deposit.amount` or `remaining.amount`. Rules:

- A `deposit` needs the booking to be `Chờ cọc 30%`.
- A `remaining` needs the booking to be `Đã đặt lịch` with the deposit paid and the remaining not paid yet, **the shoot done** (every `shoot` job of the booking is `Hoàn thành`) and **the photos chosen** (the customer's selection is not empty).

| Status | When | Body |
|---|---|---|
| 201 | started | `payment`, `status` `pending`, with the signed `redirectUrl` |
| 400 | `kind` is missing or not one of the two, or the body has another field (an amount, for example) | error with `fields` |
| 401 | no token | error |
| 403 | not the customer of this booking, or not a customer | error |
| 404 | no such booking | error |
| 409 | `invalid_state` (the booking is not in the state the `kind` needs; the message says which) | error |
| 503 | `payments_unavailable` | error |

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

{"id": "p-3001", "bookingId": "GS-1024", "kind": "deposit", "amount": 540000, "status": "pending", "redirectUrl": "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_Amount=54000000&vnp_Command=pay&vnp_TxnRef=p3001&vnp_SecureHash=…"}
```

An amount in the body is refused:

```http
POST /api/bookings/GS-1024/payments
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"kind": "deposit", "amount": 1}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "validation_failed", "message": "Dữ liệu chưa hợp lệ.", "fields": {"amount": "Trường này không được dùng."}}}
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

The deposit of GS-1023 is already paid:

```http
POST /api/bookings/GS-1023/payments
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"kind": "deposit"}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "invalid_state", "message": "Booking này đã thanh toán cọc."}}
```

The remaining 70% of GS-1024 cannot be paid before the deposit:

```http
POST /api/bookings/GS-1024/payments
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"kind": "remaining"}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "invalid_state", "message": "Booking này chưa thanh toán cọc."}}
```

The remaining 70% of GS-1023 cannot be paid before the shoot is done and the photos are chosen:

```http
POST /api/bookings/GS-1023/payments
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"kind": "remaining"}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "invalid_state", "message": "Buổi chụp chưa hoàn thành nên chưa thanh toán phần còn lại được."}}
```

The messages for a `remaining` that is refused are, in the order the server checks them: `Booking này chưa thanh toán cọc.`, `Booking này đã thanh toán đủ.`, `Booking này không nhận thanh toán.` (it is `Hoàn thành` or `Đã hủy`), `Buổi chụp chưa hoàn thành nên chưa thanh toán phần còn lại được.`, `Bạn chưa chọn ảnh nên chưa thanh toán phần còn lại được.`. For a `deposit`: `Booking này đã thanh toán cọc.` or `Booking này không nhận thanh toán cọc.`

## GET /api/payments/:id

Who may call it: customer (the payment's booking is theirs). The result page calls it to show what was paid.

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

{"id": "p-3001", "bookingId": "GS-1024", "kind": "deposit", "amount": 540000, "status": "pending", "redirectUrl": "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_Amount=54000000&vnp_Command=pay&vnp_TxnRef=p3001&vnp_SecureHash=…"}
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

## POST /api/payments/result

Who may call it: customer (the payment's booking is theirs). Reports what VNPay sent back.

Body: `query` (string, required): the query string of the return page, exactly as VNPay sent it, without the leading `?`. The payment is the one named by `vnp_TxnRef` (the payment id without its hyphen: `p3001` is `p-3001`).

What the server checks, in this order: the body (`400`), the signature `vnp_SecureHash` over every `vnp_` parameter (HMAC-SHA512 with the gateway secret; a missing, wrong or repeated parameter is `400 invalid_signature`), the terminal code `vnp_TmnCode` (`400 invalid_signature`), the payment named by `vnp_TxnRef` (`404`), that it is the caller's (`403`), and that `vnp_Amount` is the payment's amount times 100 (`400 amount_mismatch`). The payment succeeded when `vnp_ResponseCode` is `00` and `vnp_TransactionStatus` is `00`; any other code is a failure (`24` is the customer cancelling on the VNPay page).

What happens:

- **Failure**: the payment becomes `failed`. The booking does not change: it stays `Chờ cọc 30%` (deposit) and the time is not held. The customer may start a new payment.
- **Success of a `deposit`**: the schedule is checked again for the booking's slots (people and room). If it is still free, the payment becomes `succeeded`, the deposit becomes `Đã thanh toán`, `paymentStatus` becomes `Đã cọc 30%`, the booking becomes `Đã đặt lịch` (from now on the time is held), and one reminder is made for each slot (`07-reminders.md`). If a person or the room has become busy meanwhile, the answer is `409 schedule_clash` with who and when, the payment becomes `failed` and nothing else changes: the booking stays `Chờ cọc 30%`.
- **Success of a `remaining`**: the payment becomes `succeeded`, the remaining becomes `Đã thanh toán`, `paymentStatus` becomes `Đã thanh toán đủ`. The booking stays `Đã đặt lịch` until the customer receives the photos (`POST /api/bookings/:id/receive`).
- **The same result twice** is applied once: the second answer is `200` with the payment and booking as they are now. A different result for a payment that already has one is `409 invalid_state`.
- **Success for a booking that can no longer take it** (cancelled, or already paid): `409 invalid_state`, and the payment becomes `failed`.

| Status | When | Body |
|---|---|---|
| 200 | the result was recorded (or was already recorded) | `payment` (with its new `status`) and `booking` (`id`, `status`, `paymentStatus`) |
| 400 | `query` is missing or not a string (`fields.query`); `invalid_signature`; `amount_mismatch` | error |
| 401, 403, 404 | no token, not theirs, no payment with that `vnp_TxnRef` | error |
| 409 | `invalid_state`, `schedule_clash` | error |
| 503 | `payments_unavailable` | error |

A success that VNPay did not sign (the signature is wrong) changes nothing:

```http
POST /api/payments/result
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"query": "vnp_Amount=54000000&vnp_ResponseCode=00&vnp_TmnCode=TESTCODE&vnp_TransactionStatus=00&vnp_TxnRef=p3001&vnp_SecureHash=deadbeef"}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "invalid_signature", "message": "Chữ ký của kết quả thanh toán không hợp lệ."}}
```

No query at all:

```http
POST /api/payments/result
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"query": 5}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "validation_failed", "message": "Dữ liệu chưa hợp lệ.", "fields": {"query": "Gửi nguyên chuỗi kết quả mà VNPay trả về."}}}
```

A result a customer sends for somebody else's payment is refused even when it is signed; an unknown `vnp_TxnRef` is `404`. These and the successful results cannot be shown as examples, because a signed result can only come from the gateway: the examples above are the refusals, and the signed cases are tested in `server/test/payments.test.js` with a signer that holds the sandbox secret.

## Changes

- 2026-11-30: first version.
- 2026-12-13 (PA#4): the test page and `POST /api/payments/:id/result` with an `outcome` are gone. A payment goes through the VNPay sandbox: `redirectUrl` is the signed gateway address, and the result is reported with `POST /api/payments/result` carrying the signed query string of the return page, which the server verifies. `503 payments_unavailable`, `400 invalid_signature` and `400 amount_mismatch` added. The `remaining` payment needs the shoot done and the photos chosen. The file works on a fresh seed: the examples under *Setup of the examples* create `GS-1024`. The successful results are not shown as examples (only the gateway can sign them).
# ET COM API v1

Base URL: `http://localhost:8000/api/v1` locally, your domain + `/api/v1` in production.

Machine-readable spec: [openapi.yaml](openapi.yaml).

## Conventions

- All requests and responses are JSON. Send `Accept: application/json`.
- Success responses wrap the payload in `data`. Paginated lists also include `meta`.
- Authenticated endpoints need a Sanctum bearer token:
  `Authorization: Bearer <token>`
- Prices are in Ethiopian Birr (`currency: "ETB"`).

### Error format

```json
{ "message": "Unauthenticated." }
```

Validation errors return HTTP 422:

```json
{
  "message": "The phone number field format is invalid.",
  "errors": { "phone_number": ["Enter a valid Ethiopian phone number, for example 0912 345 678 (Ethio Telecom) or 0712 345 678 (Safaricom)."] }
}
```

Status codes: `200` ok, `201` created, `401` unauthenticated, `404` not found,
`422` validation error, `429` too many requests (auth and OTP endpoints are
rate limited to 10 requests per minute per IP/user).

## Ethiopian phone numbers

Accepted everywhere a phone number is taken (spaces and dashes tolerated):

| Input | Stored as |
| --- | --- |
| `0912 345 678` (Ethio Telecom) | `+251912345678` |
| `0712-345-678` (Safaricom Ethiopia) | `+251712345678` |
| `+251912345678` | `+251912345678` |
| `251912345678` | `+251912345678` |

Anything else is rejected with a 422. Phone numbers are unique per account.

## OTP verification flow

1. Register or log in, keep the returned token. The user object has
   `is_verified: false` until verified.
2. `POST /auth/otp/send` with `channel: "email"` or `channel: "sms"`
   (SMS needs a phone number on the account).
3. The user receives a 6-digit code. It expires in 10 minutes, allows
   5 attempts, works once, and a new code can be requested after 60 seconds.
4. `POST /auth/otp/verify` with the code. Email codes set `email_verified_at`,
   SMS codes set `phone_verified_at`. Either one makes `is_verified: true`.

Email codes are sent through the configured Laravel mailer (Brevo SMTP in
production, log driver locally). SMS codes go through AfroMessage when
`SMS_DRIVER=afromessage` and a token is set, otherwise the log driver.
See the README for provider setup.

## Endpoints

### POST /auth/register

```json
{
  "name": "Abebe Kebede",
  "email": "abebe@example.com",
  "phone_number": "0912 345 678",
  "password": "password",
  "password_confirmation": "password"
}
```

`phone_number` is optional but recommended for SMS verification.

Response `201`:

```json
{
  "data": {
    "user": {
      "id": 1,
      "name": "Abebe Kebede",
      "email": "abebe@example.com",
      "phone_number": "+251912345678",
      "email_verified_at": null,
      "phone_verified_at": null,
      "is_verified": false,
      "created_at": "2026-12-18T00:00:00+03:00"
    },
    "token": "<sanctum-token>",
    "token_type": "Bearer"
  },
  "message": "Account created. Verify your email or phone with a one-time code."
}
```

### POST /auth/login

Log in with email or phone. Send `login` (email or phone), or `email`, or
`phone_number`, plus `password`.

```json
{ "login": "0912 345 678", "password": "password" }
```

Response `200`: same `data` shape as register (`user`, `token`, `token_type`).
Wrong credentials return 422 with an error on `login`.

### GET /auth/me

Authenticated. Response `200`: `{ "data": { ...user } }`.

### POST /auth/logout

Authenticated. Revokes the current token.
Response `200`: `{ "message": "Logged out." }`.

### POST /auth/otp/send

Authenticated, rate limited.

```json
{ "channel": "sms" }
```

Response `200`:

```json
{
  "message": "Verification code sent.",
  "data": { "channel": "sms", "expires_in_minutes": 10 }
}
```

Cooldown, missing phone, or provider failure return 422 with an error on
`channel`.

### POST /auth/otp/verify

Authenticated, rate limited.

```json
{ "code": "123456" }
```

Response `200`:

```json
{
  "message": "Account verified.",
  "data": { "channel": "sms", "user": { "...": "...", "is_verified": true } }
}
```

Wrong, expired, reused, or over-attempted codes return 422 with an error
on `code`.

### GET /products

Public. Query parameters:

| Parameter | Meaning |
| --- | --- |
| `q` | Search title, description, brand |
| `category_id` | Only products in this category |
| `subcategory_id` | Only products in this subcategory |
| `page` | Page number, default 1 |
| `per_page` | Page size, default 30, max 50 |

Response `200`:

```json
{
  "data": [
    {
      "id": 1,
      "title": "Samsung Galaxy Phone",
      "description": "Good phone",
      "brand": "Samsung",
      "price": 15000,
      "currency": "ETB",
      "location": "Addis Ababa",
      "subcategory_id": 1,
      "category": { "id": 1, "name": "Electronics", "slug": "electronics" },
      "images": [{ "url": "/storage/...", "is_primary": true, "position": 0 }],
      "created_at": "2026-12-18T00:00:00+03:00"
    }
  ],
  "meta": { "current_page": 1, "per_page": 30, "total": 1, "last_page": 1 }
}
```

### GET /products/{id}

Public. Same product shape as the list, plus `seller`
(`id`, `name`, `phone_number`, `member_since`). Unknown id returns 404.

### GET /categories

Public.

```json
{
  "data": [
    {
      "id": 1,
      "name": "Electronics",
      "slug": "electronics",
      "icon": null,
      "subcategories": [{ "id": 1, "name": "Phones", "slug": "phones" }]
    }
  ]
}
```

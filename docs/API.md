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
`422` validation error, `429` too many requests.

Rate limits: general API 60/minute per user or IP. Register and login
10/minute per IP. OTP send 3/minute per user and 20/hour per IP, plus
service caps of 5 sends per user per hour, 10 per day, and 5 per
destination (email) per hour. OTP verify 10/minute per user.
Exceeding a cap returns `429` with a `message`. Password reset and
email verification resend are throttled the same way on the web.

## Ethiopian phone numbers

Accepted everywhere a phone number is taken (spaces and dashes tolerated):

| Input | Stored as |
| --- | --- |
| `0912 345 678` (Ethio Telecom) | `+251912345678` |
| `0712-345-678` (Safaricom Ethiopia) | `+251712345678` |
| `+251912345678` | `+251912345678` |
| `251912345678` | `+251912345678` |

Anything else is rejected with a 422. Phone numbers are unique per account.

## Telegram login (primary)

`POST /auth/telegram` with a Telegram ID token returns a Sanctum
token. The client obtains the ID token from Telegram's native login
SDK (Android/iOS) or the official Telegram Login library on the
web, using scopes `openid profile phone`. On the web, the login
pages load `telegram-login.js`, open the library popup with the
public client ID and a server-generated session nonce, and post
the returned ID token to the web endpoint `POST /auth/telegram/token`
(session login, not a Sanctum token); the manual OIDC redirect
flow (`GET /auth/telegram` + callback) remains as fallback when
the library script cannot load. The server verifies the token signature
against Telegram's JWKS plus the `iss`, `aud` and `exp` claims
before trusting it, then matches by Telegram ID, links by verified
phone number to an existing account, or creates a new account with
`phone_verified_at` set. Declining the phone share still creates
the account; posting requires a verified phone. Telegram accounts
have no password and no email until the user adds them.

## Email log in or sign up flow (fallback)

1. `POST /auth/identifier-check` with `identifier` (email address).
   Returns whether the account `exists` and a `masked_destination`
   for display, for example `a•••@example.com`. A `channel` field is
   still accepted for older clients, but only `"email"` is valid.
2. Existing account: `POST /auth/login` with password, or passwordless
   via `POST /auth/otp/start` then `POST /auth/otp/login` with the code.
3. New account: `POST /auth/otp/start` sends a code to the email,
   then `POST /auth/otp/login` with `code` and `password` creates the
   account already verified. Name and phone (shared through
   Telegram) are collected afterwards.
4. Minimal direct signup is also available: `POST /auth/register` with
   `identifier` (email) and `password` only. The old
   name/email/phone/password_confirmation payload still works, with
   email required. `name` and `email` may be `null` in user objects
   (Telegram accounts).

## Email OTP verification flow

1. Register or log in, keep the returned token. The user object has
   `is_verified: false` until a contact is verified.
2. `POST /auth/otp/send` sends a 6-digit code to the account email.
   It expires in 10 minutes, allows 5 attempts, works once, and a
   new code can be requested after 60 seconds.
3. `POST /auth/otp/verify` with the code sets `email_verified_at`.
   A verified email or a Telegram-verified phone makes
   `is_verified: true`.

Email codes are sent through the configured Laravel mailer (Brevo
SMTP in production, log driver locally). See the README for
provider and Telegram bot setup.

## Endpoints

### POST /auth/telegram

```json
{ "id_token": "<telegram-id-token>" }
```

Response `200`: same `data` shape as register (`user`, `token`,
`token_type`). The user object includes `telegram_username`,
`telegram_photo_url`, `has_telegram` and `avatar_url` (the
Telegram profile picture when set, refreshed on each login; a
user-set avatar wins; `null` means show initials). Invalid, expired or
wrong-audience tokens return 422. Rate limited.

### POST /auth/identifier-check

```json
{ "identifier": "abebe@example.com" }
```

Response `200`:
`{ "data": { "exists": true, "channel": "email", "masked_destination": "a•••@example.com" } }`.
Rate limited.

### POST /auth/otp/start

Sends a code to the email address, whether or not the account
exists yet. Rate limited (cooldown, per-destination caps).

```json
{ "identifier": "abebe@example.com" }
```

### POST /auth/otp/login

Passwordless login for an existing account. For a new identifier,
include `password` and the account is created after the code checks out.

```json
{ "identifier": "abebe@example.com", "code": "123456" }
```

Response `200`: same `data` shape as register (`user`, `token`, `token_type`).

### PATCH /auth/profile

Authenticated. Complete the profile after minimal signup. Any of
`name`, `email`, `phone_number`. Changing email or phone resets that
contact's verification timestamp.

```json
{ "name": "Abebe Kebede", "email": "abebe@example.com" }
```

### POST /auth/register

Minimal signup, email plus password only:

```json
{ "identifier": "abebe@example.com", "password": "password123" }
```

Old payload still accepted:

```json
{
  "name": "Abebe Kebede",
  "email": "abebe@example.com",
  "phone_number": "0912 345 678",
  "password": "password",
  "password_confirmation": "password"
}
```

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
      "telegram_username": null,
      "telegram_photo_url": null,
      "has_telegram": false,
      "created_at": "2026-12-18T00:00:00+03:00"
    },
    "token": "<sanctum-token>",
    "token_type": "Bearer"
  },
  "message": "Account created. Verify your email with a one-time code."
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

Authenticated, rate limited. Sends the code to the account email.
An optional `channel: "email"` field is accepted for older clients.

```json
{}
```

Response `200`:

```json
{
  "message": "Verification code sent.",
  "data": { "channel": "email", "expires_in_minutes": 10 }
}
```

Cooldown or a missing email return 422 with an error on `channel`.

### POST /auth/otp/verify

Authenticated, rate limited.

```json
{ "code": "123456" }
```

Response `200`:

```json
{
  "message": "Account verified.",
  "data": { "channel": "email", "user": { "...": "...", "is_verified": true } }
}
```

Wrong, expired, reused, or over-attempted codes return 422 with an error
on `code`.

### GET /products

Public. Query parameters:

| Parameter | Meaning |
| --- | --- |
| `q` | Search title, brand, description. Meilisearch in production, database driver locally, typo-tolerant when Meilisearch is on |
| `category_id` | Whole category: products from every subcategory under it |
| `subcategory_id` | Narrow to this subcategory |
| `location` | Exact city, for example `Addis Ababa` (see facets) |
| `min_price` | Minimum price in ETB |
| `max_price` | Maximum price in ETB |
| `condition` | `new`, `used`, or `refurbished` |
| `sort` | `newest` (default, the **Latest posts** feed), `price_asc`, or `price_desc` |
| `tenure` | Houses only: `rent` or `sale` |
| `fuel_type` | Cars only: `ev`, `petrol`, `diesel`, or `hybrid` |
| `page` | Page number, default 1 |
| `per_page` | Page size, default 30, max 50 |

Response `200`:

```json
{
  "data": [
    {
      "id": 1,
      "slug": "samsung-galaxy-phone-a1b2c3d4",
      "public_id": "a1b2c3d4",
      "url": "/products/samsung-galaxy-phone-a1b2c3d4",
      "title": "Samsung Galaxy Phone",
      "description": "Good phone",
      "brand": "Samsung",
      "price": 15000,
      "currency": "ETB",
      "location": "Addis Ababa",
      "condition": "used",
      "tenure": null,
      "fuel_type": null,
      "category_id": 1,
      "is_watchlisted": false,
      "subcategory_id": 1,
      "category": { "id": 1, "name": "Electronics", "slug": "electronics" },
      "images": [{ "url": "https://images.example.com/products/a.webp", "thumb_url": "https://images.example.com/products/a-thumb.webp", "medium_url": "https://images.example.com/products/a-medium.webp", "is_primary": true, "position": 0 }],
      "created_at": "2026-12-18T00:00:00+03:00",
      "posted_at": "2026-12-18T00:00:00+03:00"
    }
  ],
  "meta": { "current_page": 1, "per_page": 30, "total": 1, "last_page": 1 }
}
```

Invalid `sort`, `condition`, `tenure`, or `fuel_type` values return 422. `posted_at` is the exact posted date (alias of `created_at`). `tenure` is set only on Houses listings, `fuel_type` only on Cars listings, both `null` elsewhere. Filters combine
with `q` search and with each other, and the same filters drive the
web home grid, so web and API results always match. Example:
`GET /products?category_id=1&location=Addis%20Ababa&max_price=10000&condition=used&sort=price_asc`

### GET /products/facets

Public. Everything a filter UI needs in one cached call: Ethiopian
city locations (merged with locations sellers actually used),
categories with active product counts and their subcategories,
condition options, and sort options.

```json
{
  "data": {
    "locations": ["Adama", "Addis Ababa", "Hawassa"],
    "categories": [
      { "id": 1, "name": "Electronics", "slug": "electronics", "products_count": 42,
        "subcategories": [{ "id": 1, "name": "Phones" }] }
    ],
    "conditions": ["new", "used", "refurbished"],
    "sorts": ["newest", "price_asc", "price_desc"],
    "tenures": ["rent", "sale"],
    "fuel_types": ["ev", "petrol", "diesel", "hybrid"]
  }
}
```

### GET /products/{slug}

Public. Canonical product URL is `/products/{title-slug}-{public_id}`,
for example `/products/samsung-galaxy-phone-a1b2c3d4`. The `public_id`
is a random 8-character code that is never reused, so URLs are not
guessable by counting. This endpoint also accepts the bare
`public_id`, a wrong slug ending in the `public_id`, or the legacy
numeric id. On the web, numeric and wrong-slug URLs 301 redirect to
the canonical slug.

Same product shape as the list, plus `seller`
(`id`, `name`, `phone_number`, `member_since`) for Call seller, and
`is_watchlisted` (true only when the request carries a Sanctum token
for a user who saved it, false for guests). Unknown listing
returns 404. An expired (30 days), deleted or inactive listing returns **410 Gone**
with `slug` and `public_id`; its URL never points to a different
post.

### Watchlist

Auth (Sanctum bearer). Guests get 401, so clients gate saving to
login first. Saving happens from the detail page, not listing cards.

- `GET /watchlist` returns the signed-in user's saved active
  listings, newest saved first, same product shape with
  `is_watchlisted: true`, paginated meta like `GET /products`.
- `POST /products/{id}/watchlist` toggles: 201 with
  `{ "data": { "product_id": 1, "is_watchlisted": true } }` when
  saved, 200 with `is_watchlisted: false` when removed. Saving the
  same listing twice never duplicates.

### POST /products

Auth (Sanctum bearer), `multipart/form-data`. Creates a listing.
Posting needs a name and phone number on the account; without them
the response is 422 with `code: profile_incomplete`. Ask for those
at publish time, not before the seller fills the form.

| Field | Required | Notes |
| --- | --- | --- |
| `title` | yes | 3 to 255 characters. Brand plus item plus model works best |
| `subcategory_id` | yes | From `GET /categories` |
| `brand` | no | |
| `price` | yes | ETB, 0 or more |
| `negotiable` | no | `1` or `0`, default fixed price |
| `description` | no | Up to 5000 characters |
| `condition` | yes | `new`, `used`, or `refurbished` |
| `location` | yes | City, for example `Addis Ababa` |
| `images[]` | yes | 1 to 6 image files, each max 4 MB |
| `tenure` | Houses only | `rent` or `sale`. Inferred from the Rent or Sale subcategory when omitted, required for other Houses subcategories such as Land, ignored (stored `null`) elsewhere |
| `fuel_type` | Cars only | `ev`, `petrol`, `diesel`, or `hybrid`, required for the Cars subcategory only. Bikes and Spare Parts post without it. Ignored elsewhere |
| `cover_index` | no | Index into `images[]` chosen as the cover photo, default `0`. The cover becomes `primary_image` and first in `images` |

Compress photos on the client before upload: resize the long edge
to 1600px, encode WebP quality 0.82 (JPEG fallback), strip EXIF.
A 6 MB phone photo becomes roughly 300 to 500 KB. The server
validates type and size anyway and queues 400/800/1600px WebP
variants. Image bytes live on disk or Cloudflare R2, never in the
database; only paths and order are stored.

Returns 201 with the product shape, including `negotiable`,
`expires_at`, `days_remaining`, `primary_image`, and `images` with
`thumb_url`, `medium_url`, `url`, `is_primary`, `position`.

**30-day rule:** every ad is removed from the platform 30 days
after posting. It disappears from lists, search, suggestions and
facets at expiry, its detail returns 410, and there is no renew;
post a new ad to sell again. A daily job
(`php artisan products:purge-expired`) deletes the image files
from storage and keeps only text metadata (who posted what, when,
with what details) in an archive table staff can view. Product
responses expose `expires_at`, `is_expired` and `days_remaining`.

### POST /products/{id} (update)

Auth, owner only (403 otherwise), `multipart/form-data`. Same
fields as create. `images[]` adds new photos,
`removed_images[]` deletes existing image ids, and
`image_order[]` sets the exact photo order with tokens
`existing:{id}` and `new:{index into images[]}`. First token is
the cover. The total after the update must stay between 1 and 6
photos. PUT with the same body also works. On the web, tapping a
photo in the post or edit flow sets it as the cover.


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

### GET /search/suggestions?q=head

Public, rate limited to 120/minute per IP. `q` is required, 2 to 255
characters. One response for the autocomplete dropdown: query
suggestions, product previews with image and price, and category
scopes. Works on Meilisearch (typo tolerant, synonyms like
phone/mobile) and the database driver locally. Cached 60 seconds.

```json
{
  "suggestions": ["Wireless Headphones Pro"],
  "products": [
    { "id": 12, "slug": "wireless-headphones-pro-x7k2p9qa", "public_id": "x7k2p9qa",
      "url": "/products/wireless-headphones-pro-x7k2p9qa", "title": "Wireless Headphones Pro",
      "brand": "AudioMaster", "price": 2999, "thumb_url": "/storage/.../thumb.webp", "category": "Electronics" }
  ],
  "categories": [{ "id": 1, "name": "Electronics", "slug": "electronics" }]
}
```

## Product images

Clients compress before upload (1600px long edge, WebP quality
0.82, EXIF stripped). Uploaded images are then converted to WebP
variants on a queue job: `url` is the
full image capped at 1600px wide, `medium_url` is 800px for detail
pages, `thumb_url` is 400px for grids and lists, all quality 80.
Use `thumb_url` in lists to save your users' data. In production the
URLs point at the Cloudflare R2 CDN custom domain; locally they are
`/storage/...` paths. Variants are null-safe: until processing
finishes, thumb and medium fall back to the original URL.


### GET /admin/archived-listings

Auth (Sanctum bearer), staff only: every role except the regular
`user` role (currently `master_admin` and `moderator`). Regular
users, including the poster, and guests cannot access it.
Query: `q` (title, poster name/phone, public_id), `page`,
`per_page` (max 50). Returns text-only metadata of ads removed
after 30 days: poster name/phone/email/Telegram username, title,
category, subcategory, brand, price, condition, location,
description, `posted_at`, `expired_at`, `removed_at`, `slug`,
`public_id`. No image files or image URLs are kept.

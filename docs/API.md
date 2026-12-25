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

Status codes: `200` ok, `201` created, `401` unauthenticated, `403`
forbidden (signed in but not allowed, including suspended writes),
`404` not found, `410` listing gone, `422` validation error, `429`
too many requests.

Rate limits: general API 60/minute per user or IP. Register and login
10/minute per IP. OTP send 3/minute per user and 20/hour per IP, plus
service caps of 5 sends per user per hour, 10 per day, and 5 per
destination (email) per hour. OTP verify 10/minute per user.
Exceeding a cap returns `429` with a `message`. Password reset and
email verification resend are throttled the same way on the web.

## Roles and permissions

Three roles: `admin`, `moderator`, `user`. The old `master_admin`
role was renamed to `admin` by migration; existing admins keep
their access and the API always reports the role as `admin`.

Every auth response that returns a user (register, login, Telegram,
Google, mobile social sign-in, OTP login, `GET /auth/me`,
`PATCH /auth/profile`) includes:

```json
{
  "role": "moderator",
  "roles": ["moderator"],
  "permissions": ["listings.create", "reports.review"],
  "is_suspended": false,
  "suspension_reason": null,
  "warning_count": 0
}
```

`role` is the primary role as one string. `permissions` is the full
effective permission list for that account. Clients should gate
staff UI on `role` or `permissions`, and must still handle `403`
from the server, which enforces every rule.

| Permission | user | moderator | admin |
| --- | --- | --- | --- |
| `listings.create`, `listings.update-own`, `listings.delete-own`, `listings.mark-sold-own` | yes | yes | yes |
| `watchlist.manage`, `profile.update-own`, `reports.create` | yes | yes | yes |
| `reports.review`, `listings.moderate` | no | yes | yes |
| `users.warn`, `users.suspend` | no | regular users only | yes, except admins |
| `archived.view-metadata` (no poster contact) | no | yes | yes |
| `archived.view-full` (with poster contact) | no | no | yes |
| `users.manage-roles`, `users.delete`, `users.restore` | no | no | yes |
| `listings.force-delete`, `listings.restore`, `listings.feature` | no | no | yes |
| `categories.manage`, `settings.manage`, `announcements.manage` | no | no | yes |
| `analytics.view`, `audit.view` | no | no | yes |

What each role can do, in plain terms:

- **user**: browse, search, view listings and seller contact, post,
  edit, delete and mark sold only their own listings, watchlist,
  own profile and settings, report a listing or seller. No archived
  ads, no other account private data, no moderation or analytics.
- **moderator**: everything a user can, plus review reports, hide,
  remove and restore any listing with a required reason, warn,
  suspend and unsuspend regular users, and view archived metadata
  without poster contact details. Moderators cannot promote anyone,
  change settings or categories, see analytics or the audit log,
  permanently delete anything, or act on admins and moderators.
- **admin**: everything a moderator can, plus create, promote,
  demote and remove moderators and admins, manage categories and
  subcategories, view real analytics, platform settings, featured
  listings, announcements, permanently delete and restore accounts
  and listings, full archived records with contact details, and the
  audit log. The last admin cannot be demoted or deleted.

Every moderation and admin action is written to the audit log with
the actor, action, subject and reason.

### Suspension

A suspended account can still log in, browse, search, view listings
and use the watchlist (including toggling saves). Writes are
blocked with `403` and code `account_suspended`: posting, editing,
deleting or marking sold, reporting, profile changes and other
writes. Logout still works. Suspending an account revokes its API
tokens immediately, so the client must log in again and will then
see `is_suspended: true` with `suspension_reason` in the user
object. Show that reason and disable write actions in the UI.

### Listing visibility

Hidden and removed listings are excluded from browse, search,
facets, suggestions and the home grid. Their detail returns `404`
to guests and non-owner regular users; the owner and staff can view
it and see `moderation_status`, `moderation_reason` and
`moderated_at`. Sold listings also leave browse, but the detail
stays public with `is_sold: true` and `sold_at`. Product objects
always include `is_sold`, `sold_at` and `is_featured`. Featured
listings sort first within the chosen sort order.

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

## Google login

`POST /auth/google` with a Google ID token returns a Sanctum
token, same shape as Telegram login. On the web, Continue with
Google runs the OIDC Authorization Code flow with PKCE
(`GET /auth/google` + callback). Scopes are `openid email
profile`. The server verifies the token signature against
Google's JWKS plus the `iss`, `aud` and `exp` claims, and only a
verified email may link or create an account: an unverified
email is rejected with 422 and never matched. Accounts match by
Google subject id first, then by verified email. New Google
accounts have a verified email, no password and no phone until
the user adds them; posting still requires a verified phone.
The user object includes `has_google`.

Google setup (server owner, once): in Google Cloud Console,
configure the OAuth consent screen (External, app name ET COM,
scopes `openid`, `email`, `profile`), create a Web application
OAuth client with authorized origin
`https://etcom.thephoneboss.net` and redirect URI
`https://etcom.thephoneboss.net/auth/google/callback`, publish
the consent screen, then put the client ID and secret in the
server `.env` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`
(and `GOOGLE_REDIRECT_URI` with the redirect URI above). The
secret lives in the server `.env` only, never in the repo or
the app. Until those values exist, the web Google button stays
hidden and Google endpoints answer plainly that Google login is
not set up yet.

## Mobile social sign-in (Telegram and Google)

The app signs in through the system browser, using the same
provider flows as the web. The native Telegram SDK route needs
BotFather native app registration plus a GitHub Packages token,
so browser OIDC is the chosen route for both providers.

1. The app generates a PKCE verifier (43 to 128 unreserved
   characters, kept in the app only) and computes
   `code_challenge = base64url(sha256(verifier))`.
2. `POST /auth/{provider}/mobile/start` with `code_challenge`,
   where provider is `telegram` or `google`. Response `201`:
   `attempt_id`, `authorization_url` (on this domain) and
   `expires_in: 600`. Rate limited like other auth endpoints.
3. The app opens `authorization_url` in the system browser. The
   server redirects to the provider; the provider returns to
   the normal web callback, which finishes the attempt and
   lands the browser on a plain done page with an Open ET COM
   button (`etcom://auth/{provider}`). No code, token or
   attempt id ever appears in that page or URL. A cancelled or
   failed sign-in lands on a matching failed page.
4. The app polls `POST /auth/{provider}/mobile/exchange` with
   `attempt_id` and `code_verifier`, about every 2 seconds,
   until a final status:
   - `202` with `data.status: "pending"`: browser flow still
     running, keep polling.
   - `200`: same `data` shape as Telegram login (`user`,
     `token`, `token_type`). The attempt is consumed; it can
     never be exchanged again.
   - `409` with `data.status: "consumed"`: already exchanged.
   - `410` with `data.status: "expired"`: ten minutes passed,
     start a new attempt.
   - `422` with `data.status: "failed"`: cancelled or failed in
     the browser, start a new attempt.
   - `422` plain message: the verifier does not match the
     challenge. Nothing is consumed.
   - `404`: unknown attempt, or the provider does not match the
     attempt.
   - `429`: polling too fast. Poll about every 2 seconds.

Suspended accounts can log in through every method, mobile
included; write endpoints still block them.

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

### POST /auth/google

```json
{ "id_token": "<google-id-token>" }
```

Response `200`: same `data` shape as register (`user`, `token`,
`token_type`). The user object includes `has_google`. Invalid,
expired, wrong-audience or unverified-email tokens return 422.
Rate limited.

### POST /auth/{provider}/mobile/start

Provider is `telegram` or `google`.

```json
{ "code_challenge": "<base64url-sha256-of-app-verifier>" }
```

Response `201`:

```json
{
  "data": {
    "attempt_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "authorization_url": "https://etcom.thephoneboss.net/auth/telegram/mobile/9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "expires_in": 600
  }
}
```

Open `authorization_url` in the system browser. An invalid
challenge returns 422. Rate limited like other auth endpoints.

### POST /auth/{provider}/mobile/exchange

```json
{ "attempt_id": "<attempt-id>", "code_verifier": "<app-verifier>" }
```

Poll about every 2 seconds. Responses: `202` pending, `200`
with the Sanctum token shape (once only), `409` consumed,
`410` expired, `422` failed or wrong verifier, `404` unknown
attempt or provider mismatch. See Mobile social sign-in above.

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
      "has_google": false,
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


### POST /products/{id}/report and POST /users/{id}/report

Auth. Report a listing or a seller. Body: `reason` (required),
`details` (optional). Reporting your own listing or yourself
returns `422`. Suspended accounts get `403`. Returns `201` with
the report (`status: "open"`).

### POST /products/{id}/mark-sold

Auth, own listing only (`403` otherwise). Sets `sold_at`; the
listing leaves browse and search, the detail stays public with
`is_sold: true`.

### DELETE /products/{id}

Auth, own listing only. Soft delete; the public URL answers `410`.
Staff removing another seller listing use the moderation remove
endpoint below, which is audit-logged and reversible.

### GET /announcements

Public. Active announcements inside their start and end window
only: `id`, `title`, `body`, `is_active`, `starts_at`, `ends_at`.

## Moderation endpoints (moderator and admin)

### GET /moderation/reports?status=open

Permission `reports.review`. Filter by `status` (`open`,
`reviewing`, `resolved`, `dismissed`), paginated with `page` and
`per_page` (max 50). Each report includes reporter, product and
reported user summaries.

### PATCH /moderation/reports/{id}

Body: `status` (required), `resolution` (optional). Records the
reviewer and time, writes an audit entry.

### POST /moderation/products/{id}/hide and /remove

Permission `listings.moderate`. Body: `reason` (required, `422`
without it). Hide and remove both take the listing out of browse;
remove is not a soft delete, so restore works. Returns the product
with moderation fields.

### POST /moderation/products/{id}/restore

Permission `listings.moderate`. Body: `reason` (optional). Sets
the listing back to visible.

### GET /moderation/users?q=

Permissions `users.warn` or `users.suspend`. Search by name, email
or phone. Moderators see regular users only; admins see everyone.
Each user includes `role`, `is_suspended`, `suspension_reason`,
`warning_count` and `listings_count`.

### POST /moderation/users/{id}/warn and /suspend

Body: `reason` (required). Moderators may only act on regular
users; acting on a moderator or admin returns `403`, as does
acting on yourself. Warn increments `warning_count`. Suspend sets
the suspension, revokes the account API tokens, and blocks writes
(see Suspension above).

### POST /moderation/users/{id}/unsuspend

Clears the suspension. Same target rules as warn and suspend.

## Admin endpoints

All admin endpoints return `403` for moderators and regular users.

### GET /admin/users?q=&role=

Permission `users.manage-roles`. All accounts including
soft-deleted ones (`deleted_at` set), filterable by search text
and `role` (`admin`, `moderator`, `user`).

### POST /admin/users

Body: `name`, `email`, `password`, `role` (all required),
`phone_number` (optional, Ethiopian format). Creates the account
with exactly that role. Returns `201`.

### PATCH /admin/users/{id}/role

Body: `role` (`admin`, `moderator` or `user`). Promote or demote.
Demoting the last admin returns `422`.

### DELETE /admin/users/{id}

Soft delete; API tokens are revoked. Deleting yourself or the
last admin returns `422`.

### POST /admin/users/{id}/restore

Restore a soft-deleted account. `404` if there is no deleted
account with that id.

### DELETE /admin/users/{id}/force

Permanently delete a live or soft-deleted account. Same self and
last-admin guards.

### POST /admin/categories, PATCH /admin/categories/{id}, DELETE /admin/categories/{id}

Permission `categories.manage`. Body: `name` (required), `slug`,
`description`, `icon`, `is_active`, `position` (optional). Delete
returns `422` while the category still has listings.

### POST /admin/categories/{id}/subcategories, PATCH /admin/subcategories/{id}, DELETE /admin/subcategories/{id}

Same fields and delete guard as categories.

### GET /admin/settings and PUT /admin/settings

Permission `settings.manage`. GET returns
`{ "data": { "settings": { "key": "value" } } }`. PUT takes
`{ "settings": { "key": value } }` and stores each pair; values
keep their JSON type.

### GET /admin/announcements, POST /admin/announcements, PATCH /admin/announcements/{id}, DELETE /admin/announcements/{id}

Permission `announcements.manage`. Body: `title`, `body`
(required on create), `is_active`, `starts_at`, `ends_at`
(optional). The public list is `GET /announcements`.

### POST /admin/products/{id}/feature

Permission `listings.feature`. Body: `featured` (boolean,
required). Featured listings sort first in browse and search.

### GET /my/products

Any signed-in account. Own listings including sold, hidden and
removed, newest first, paginated (`per_page` up to 50), with
moderation fields for the owner. Powers My listings in Flutter.

### GET /admin/categories

Permission `categories.manage`. All categories with subcategories,
including inactive ones, for the admin category manager.

### GET /admin/analytics

Permission `analytics.view`. Real counts only, from live queries:
users total, by role, suspended, deleted, new in 7 and 30 days;
listings total, active, sold, hidden, removed, expired, featured,
deleted, new in 7 and 30 days; reports by status; watchlist
saves; archived count; top categories by listings. There is no
payment system, so there are no revenue or order numbers.

### GET /admin/audit-logs?action=

Permission `audit.view`. Paginated, newest first, optional exact
`action` filter (for example `listing.hidden`, `user.suspended`,
`user.role_changed`). Each entry has actor, action, subject type
and id, reason, metadata and time.

### DELETE /admin/products/{id}/force

Permission `listings.force-delete`. Permanently deletes a live or
soft-deleted listing.

### POST /admin/products/{id}/restore

Permission `listings.restore`. Restores a soft-deleted listing.
`404` if there is no deleted listing with that id.

### GET /admin/archived-listings

Staff only. Admins (`archived.view-full`) see poster name, phone,
email and Telegram username. Moderators (`archived.view-metadata`)
see the same metadata with `poster_phone`, `poster_email` and
`poster_telegram_username` set to `null`, and search does not
match contact fields for them. Regular users and guests get `403`
or `401`. Query: `q` (title, poster name, public_id, plus contact
fields for admins), `page`, `per_page` (max 50). Text-only
metadata of ads removed after 30 days; no image files or URLs are
kept.

## Promoting a live account to admin

Roles and permissions are seeded by `RoleSeeder`, which the
production `db:seed` runs without creating any accounts. To make
an existing registered account an admin or moderator, run on the
server:

```bash
php artisan tinker --execute="App\Models\User::where('email','YOUR_EMAIL')->first()->syncRoles(['admin']);"
```

Use `moderator` for a moderator. The local dev accounts
(`admin@etcom.test`, `moderator@etcom.test`, `user@etcom.test`,
password `password`) only seed in local or testing environments,
or where `SEED_DEV_DATA=true` is set explicitly. Never enable that
in production.

# ET COM / እጅ በእጅ

A simple, free marketplace for Ethiopia. Browse and post items for sale,
built with Laravel 12, Inertia, React and TypeScript.

## Run locally

```bash
composer install
npm install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
php artisan migrate --seed
php artisan storage:link
npm run build
php artisan serve
```

Open http://127.0.0.1:8000. For frontend development use `npm run dev`
in a second terminal instead of `npm run build`.

Seed product images are generated locally on seed (gradient art per
product title under `storage/app/public/products/seed/`), no network
needed, so the dev grid, product pages and search suggestions show
real images. On an existing database with broken seeded images, fix
them without reseeding everything:

```bash
php artisan db:seed --class=ProductSeeder
```

That only repairs image rows pointing at missing files; it does not
duplicate products. For a clean start use
`php artisan migrate:fresh --seed`.

## Accounts: Telegram first, email fallback

**Continue with Telegram** is the primary sign-in. It uses Telegram
OpenID Connect (scopes `openid profile phone`), so Telegram confirms
the user's name, username, photo and, with their consent, their
verified phone number. No password and no code to type. The
Telegram profile picture, when set, becomes the account avatar
(header, sidebar, seller card, API `avatar_url`), refreshed on
each login; a user-set avatar wins and initials are the fallback. A verified
phone matching an existing account links Telegram to that account
instead of creating a duplicate. Declining the phone share still
creates the account for browsing; posting requires a verified phone
and re-asks through Telegram. Passwords are optional for Telegram
accounts and can be set later in settings.

Email is the fallback and recovery path (Telegram returns no email):
one email address first, existing accounts get a password step with
an email-code "try another way" option, new accounts verify a
6-digit email code first, set a password, then complete their
profile. Email codes expire in 10 minutes, allow 5 attempts, and
can be resent after 60 seconds. Browsing stays public.

### Telegram bot setup (production)

The bot already exists: **ET COM**,
[@etcom_market_bot](https://t.me/etcom_market_bot). In @BotFather
its Login Widget is set to OpenID Connect Login (OAuth 2.0) with
the default RS256 signing algorithm, and a Client ID and Secret
exist there. Redirect URIs and Trusted Origins are still empty
because the production domain is not decided yet. Once it is:

1. Open @BotFather, select @etcom_market_bot, then **Login Widget**.
2. Add the redirect URI `https://<domain>/auth/telegram/callback`
   and the trusted origin `https://<domain>`. Telegram only
   redirects to registered HTTPS URLs.
3. Copy the Client ID and Client Secret shown there into `.env`
   (the bot token is only needed later, for bot messaging):

```env
TELEGRAM_CLIENT_ID=<client id from BotFather>
TELEGRAM_CLIENT_SECRET=<client secret from BotFather>
# TELEGRAM_REDIRECT_URI=https://yourdomain.com/auth/telegram/callback
```

Never commit real values. `.env.example` only contains empty values.

Local development needs no bot: with the Telegram values empty and
`APP_ENV=local`, Continue with Telegram uses a guarded fake dev
login (local environment only), and email codes use the `log`
mailer, written to `storage/logs/laravel.log`.

### Email codes with Brevo (free tier)

Brevo's free plan sends 300 emails per day. Sign up at brevo.com,
verify a sender, create an SMTP key (Settings, SMTP & API), then set
in `.env`:

```env
MAIL_MAILER=smtp
MAIL_HOST=smtp-relay.brevo.com
MAIL_PORT=587
MAIL_USERNAME=<your Brevo login email>
MAIL_PASSWORD=<your Brevo SMTP key>
MAIL_FROM_ADDRESS=<a sender verified in Brevo>
```

## API

Sanctum token API under `/api/v1`: Telegram login
(`POST /auth/telegram` with a Telegram ID token), email register and
login, email OTP send/verify, current user, logout, and public
products and categories.

- Human-readable docs: [docs/API.md](docs/API.md)
- OpenAPI 3 spec: [docs/openapi.yaml](docs/openapi.yaml)

## Tests

```bash
php artisan test
```

## Scaling: search, caching, images, rate limits

### Search with Meilisearch

Search runs through Laravel Scout. The default `database` driver
needs no extra server and is what local development and tests use.
For production, run Meilisearch and switch the driver:

```bash
docker run -d --name meilisearch -p 7700:7700 \
  -e MEILI_MASTER_KEY=<a-long-random-key> \
  -v meili_data:/meili_data getmeili/meilisearch:latest
```

```env
SCOUT_DRIVER=meilisearch
MEILISEARCH_HOST=http://127.0.0.1:7700
MEILISEARCH_KEY=<same master key>
```

```bash
php artisan scout:sync-index-settings
php artisan scout:import "App\Models\Product"
```

No Docker? Download the official binary instead:

```bash
curl -L -o meilisearch https://github.com/meilisearch/meilisearch/releases/download/v1.11.3/meilisearch-linux-amd64
chmod +x meilisearch
MEILI_MASTER_KEY=<a-long-random-key> ./meilisearch --http-addr 127.0.0.1:7700
```

Index settings live in `config/scout.php`: searchable
title/brand/category_name/description (in that ranking order),
filterable category/subcategory/user/is_active, sortable
price/created_at, typo tolerance on, and marketplace synonyms
(phone/mobile/smartphone, tv/television, laptop/notebook,
car/vehicle, house/home, fridge/refrigerator, sofa/couch).
Settings apply when you run `scout:sync-index-settings`; rerun it
after changing them. Only active products are indexed. Keep a queue
worker running in production (`php artisan queue:work`) so product
changes sync to the index and image jobs process.

Verify typo search works after import:

```bash
curl "http://127.0.0.1:8000/api/v1/search/suggestions?q=hedphones"
```

It should still return headphone products. The web search box uses
this endpoint for its suggestions dropdown, and Ctrl+K (Cmd+K on
Mac) opens the same search as a command palette on desktop.

### Filters

The Filters button on top of the home grid (bottom sheet on mobile,
side panel on desktop) filters by category, subcategory, location,
price range in ETB, condition, and sort. Clicking a category in the
sidebar or the sheet shows the whole category, every subcategory
under it; the chevron only expands the subcategory list, and picking
a subcategory narrows the results. Active filters show as removable
chips and live in the URL, so filtered views are shareable. The API
accepts the same parameters on `GET /api/v1/products` plus
`GET /api/v1/products/facets` for locations and category counts.
One shared filter implementation (`app/Support/ProductFilters.php`)
serves web and API, with Meilisearch filterable attributes for
location, condition, and price in production.

### Posting an item

Four steps: Photos, Details, Price and location, Review. Max 6
photos, tap a photo to set it as the cover, drag or use arrows to reorder. Photos
are compressed in the browser before upload (long edge 1600px,
WebP quality 0.82, JPEG fallback on Safari, EXIF and GPS stripped),
so a 6 MB phone photo uploads as roughly 300 to 500 KB. The server
still validates type and size (max 4 MB each) and queues
400/800/1600px WebP variants. Image files live on disk locally or
Cloudflare R2 in production (`IMAGE_DISK=r2` plus the `R2_` env
values); the database stores only paths and order, never image
bytes. Drafts autosave on the device, including compressed photos
when they fit, so closing the page does not lose work. Name and
phone are asked at publish time only. The same flow edits existing
listings, and `POST /api/v1/products` plus
`POST /api/v1/products/{id}` give Android the identical rules.
One shared implementation: `app/Support/ProductPosting.php`.


### Redis and caching

Production runs Redis heavily: cache, sessions, queue, and rate
limits all live there, so every app server shares one state.

```bash
docker run -d --name redis -p 6379:6379 -v redis_data:/data redis:7-alpine redis-server --appendonly yes
```

```env
CACHE_STORE=redis
SESSION_DRIVER=redis
QUEUE_CONNECTION=redis
CACHE_LIMITER_STORE=redis
REDIS_CLIENT=phpredis
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
```

`phpredis` needs the php-redis extension (fastest). `predis/predis`
is bundled as a pure PHP fallback: set `REDIS_CLIENT=predis` if the
extension is not available.

What is cached, all with versioned keys that invalidate on any
product, category, or subcategory change, and lock-based stampede
protection so one request rebuilds while others wait:

- Product lists per exact filter set plus page: 120 seconds
- Product detail, web and API: 300 seconds
- Filter facets (locations, category counts): 3600 seconds
- Categories: 3600 seconds
- Search suggestions: 60 seconds

Local development needs none of this: the file cache and sync queue
defaults in `.env.example` work as is. Database indexes cover
category/subcategory/user plus created_at, price, condition,
location, image position, and OTP lookups. `category_id` is
denormalized onto products and synced from the subcategory on save.

### Images: WebP pipeline and Cloudflare R2 CDN

Uploads are converted by the queued `ProcessProductImage` job to
WebP quality 80: full max 1600px, medium 800px, thumb 400px. Grids
use thumbs, detail pages use medium. Run a queue worker in
production (`php artisan queue:work`); locally the sync driver works.

Production storage is Cloudflare R2: free 10 GB, no egress fees,
which matters for Ethiopian users on mobile data. Bunny CDN was
rejected because its Africa bandwidth pricing is expensive.

1. Cloudflare dashboard, R2, create a bucket, for example `et-com-images`.
2. Create an R2 API token with object read/write on that bucket.
3. Connect a custom domain, for example `images.yourdomain.com`, to
   the bucket so Cloudflare cache serves the images.
4. Set in `.env`:

```env
IMAGE_DISK=r2
R2_ACCESS_KEY_ID=<token id>
R2_SECRET_ACCESS_KEY=<token secret>
R2_BUCKET=et-com-images
R2_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
R2_PUBLIC_URL=https://images.yourdomain.com
```

Locally keep `IMAGE_DISK=public` and run `php artisan storage:link`.
If `IMAGE_DISK=r2` is set before the R2 values are filled in, the
app falls back to the local public disk so posting keeps working;
fill every `R2_` value and images go to R2 automatically. Search
behaves the same way: if Meilisearch is configured but not
running, search and suggestions fall back to the database instead
of erroring.

### 30-day ad lifetime

An ad stays posted for a maximum of 30 days, to reduce storage
costs. At 30 days it is gone from the platform: lists, search,
suggestions and facets exclude it immediately, its URL answers
410 Gone, and there is no renew. To sell again, post a new ad.
The daily scheduler job `php artisan products:purge-expired`
deletes the expired ad's image files from storage and keeps only
text metadata (who posted what, at what time, with what details)
in the `archived_listings` table. Every staff role
(`master_admin`, `moderator`, any future non-`user` role) can view
that table at `/archived-listings`; regular users, including the
poster, and guests cannot. Run the Laravel scheduler in
production (`php artisan schedule:run` every minute via cron) so
the daily purge runs.

### Rate limits on email and OTP

Email sends cost money and attract abuse, so they are capped:
OTP send 5 per user per hour, 10 per day, 5 per destination per
hour, plus per-IP route throttles; OTP verify 10/minute; password
reset 3/hour per email and 10/hour per IP; email verification
resend 6/minute and 10/hour; register/login 10/minute per IP;
general API 60/minute. Limits return 429 with a clear message.


## Product URLs

Canonical listing URL: `/products/{title-slug}-{public_id}` where
`public_id` is a random 8-character code, never reused. Legacy numeric
URLs and wrong slugs 301 to the canonical URL. Deleted or inactive
listings answer 410 Gone and never point to a different post. Guests
can open listing pages. Search uses ⌘K (Ctrl+K and Cmd+K both work).

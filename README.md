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

## Accounts and OTP verification

New accounts verify with a 6-digit one-time code sent by email or SMS
(Ethiopian numbers: Ethio Telecom 09, Safaricom 07, also accepted as
+251). Codes expire in 10 minutes, allow 5 attempts, and can be resent
after 60 seconds. Either channel verified is enough to post items,
open the dashboard, and use settings. Browsing stays public.

With the default local settings no provider account is needed: email
uses the `log` mailer and SMS uses the `log` driver, so codes are
written to `storage/logs/laravel.log`.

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

### SMS codes with AfroMessage

AfroMessage is the Ethiopian SMS provider used here. The Beta Tester
plan is free for testing (codes only go to verified contacts). Going
to production needs an Ethiopian business license and a contract with
AfroMessage; after that SMS is charged per message. Sign up at
afromessage.com, copy your API token, then set in `.env`:

```env
SMS_DRIVER=afromessage
AFROMESSAGE_TOKEN=<your AfroMessage API token>
AFROMESSAGE_SENDER_ID=<optional approved sender name>
```

Never commit real keys. `.env.example` only contains empty values.
SMSHub (smshub.et, no business license, Fayda ID) is a possible
future SMS driver; it is not implemented yet.

## API

Sanctum token API under `/api/v1`: register, login by email or phone,
OTP send/verify, current user, logout, and public products and
categories.

- Human-readable docs: [docs/API.md](docs/API.md)
- OpenAPI 3 spec: [docs/openapi.yaml](docs/openapi.yaml)

## Tests

```bash
php artisan test
```

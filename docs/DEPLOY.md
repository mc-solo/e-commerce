# ET COM cPanel Deploy Guide

Dev phase host: **https://etcom.thephoneboss.net** on the existing cPanel
account (user `thephofv`). A separate domain comes later; the last section
covers that move.

Layout on the server:

- App: `/home/thephofv/etcom` (outside `public_html`, cloned by cPanel Git)
- Subdomain document root: `/home/thephofv/etcom/public`
- Database: MySQL, created in cPanel
- Cache, session, queue: database drivers (shared hosting has no Redis
  and no persistent workers)
- Search: Scout database driver until a Meilisearch instance exists
- Images: local public disk until the Cloudflare R2 bucket is ready
- Frontend: `public/build` is committed to the repo, the server never
  runs Vite. Run `npm run build` locally before every push that changes
  frontend code.

## 1. Create the subdomain

cPanel > Domains > Create A New Domain:

- Domain: `etcom.thephoneboss.net`
- Document Root: `/home/thephofv/etcom/public`
- Untick "Share document root" if it is offered.

If the subdomain already exists with a different document root, edit it
under Domains and set the document root to the path above.

## 2. PHP version and extensions

cPanel > MultiPHP Manager: set `etcom.thephoneboss.net` to PHP 8.3.

cPanel > Select PHP Version > Extensions, enable at least:
`gd` (with WebP support, used by the image pipeline), `intl`,
`mbstring`, `bcmath`, `zip`, `exif`, `curl`, `dom`, `fileinfo`,
`openssl`, `pdo_mysql`, `tokenizer`, `xml`.

## 3. Create the database

cPanel > MySQL Databases:

- Create database `etcom` (full name becomes `thephofv_etcom`)
- Create user `etcom` (full name `thephofv_etcom`) with a strong password
- Add the user to the database with ALL PRIVILEGES

Keep the password for the `.env` step. It goes only into the server
`.env`, never into the repo or chat.

## 4. Clone the repo with cPanel Git

cPanel > Git Version Control > Create:

- Clone URL: `https://github.com/mc-solo/e-commerce.git`
- Repository Path: `/home/thephofv/etcom`
- Repository Name: `etcom`

The repo root is the Laravel root. Do not clone into `public_html`.

## 5. Environment file

cPanel > File Manager > `/home/thephofv/etcom`:

1. Copy `.env.production.example` to `.env`
2. Edit `.env` and fill in:
   - `DB_PASSWORD` from step 3
   - Brevo `MAIL_USERNAME` and `MAIL_PASSWORD`
   - `TELEGRAM_CLIENT_ID` and `TELEGRAM_CLIENT_SECRET` from BotFather
     (@etcom_market_bot)
3. Leave `APP_KEY` empty for now, the next step generates it.
4. Keep `SEED_DEV_DATA=false`. The etcom.test dev accounts and fake
   products are blocked in production by the seeder guard; only set it
   to `true` on a throwaway dev database, never on this deployment
   while it is reachable from the internet.

## 6. First deploy

cPanel > Git Version Control > `etcom` > Manage > Deploy HEAD Commit.
That runs `.cpanel.yml`, which runs `deploy.sh`:

- detects the PHP binary and composer, fails loudly if either is missing
- `composer install --no-dev --optimize-autoloader`
- `php artisan migrate --force`
- `php artisan storage:link`
- `php artisan config:cache` and `view:cache`

If composer is missing on the server, download `composer.phar` from
getcomposer.org and upload it into `/home/thephofv/etcom` (or the home
directory) with File Manager, then deploy again. `deploy.sh` picks it up.

Then in cPanel > Terminal (or any shell access), from `~/etcom`:

```bash
php artisan key:generate
php artisan db:seed --force
php artisan config:cache
```

Use the same PHP binary the deploy printed (for example `ea-php83`)
instead of plain `php` if plain `php` is an older version.

`db:seed` in production creates roles (admin, moderator, user, with
their permissions) and categories only. No dev accounts, no fake
products. Run it after every deploy that adds roles or permissions;
it is safe to run repeatedly.

The old `master_admin` role was renamed to `admin` by the RBAC
migration (issue #71). Existing admin accounts keep their access;
no manual step is needed for them.

Create your real admin account by signing in with Telegram on the
site (the only sign-in), then promote it in Terminal by its verified
phone number:

```bash
php artisan tinker --execute="App\Models\User::where('phone_number','+2519XXXXXXXX')->first()->syncRoles(['admin']);"
```

Use `moderator` instead of `admin` for a moderator account. Never
seed the local dev accounts (`admin@etcom.test` and friends) in
production; they only exist where `SEED_DEV_DATA=true` or the
environment is local or testing.

## 7. Cron jobs

cPanel > Cron Jobs. Add both, every minute (`* * * * *`). Replace
`ea-php83` with the PHP binary the deploy printed if it differs.

Scheduler (30-day listing purge and other scheduled work):

```bash
cd /home/thephofv/etcom && ea-php83 artisan schedule:run >> /dev/null 2>&1
```

Queue (WebP image processing jobs; exits when the queue is empty):

```bash
cd /home/thephofv/etcom && ea-php83 artisan queue:work --stop-when-empty --tries=3 >> /dev/null 2>&1
```

## 8. SSL

cPanel > SSL/TLS Status: run AutoSSL for `etcom.thephoneboss.net` and
wait until the certificate shows as issued. The site must load over
https before Telegram sign-in is configured, because the redirect URI
is https.

## 9. Telegram sign-in

In @BotFather for @etcom_market_bot (Login Widget / OpenID Connect
settings), set:

- Redirect URI: `https://etcom.thephoneboss.net/auth/telegram/callback`
- Trusted origin: `https://etcom.thephoneboss.net`

No further BotFather change is needed for the web login flow: the
login pages use Telegram's official Login library popup with the
already-registered trusted origin, and the manual redirect flow
above stays as fallback. One caution from Telegram's docs: the
library popup communicates through a popup window, so the site
must not send `Cross-Origin-Opener-Policy: same-origin`; if that
header is ever added, use `same-origin-allow-popups` instead or
the popup login will fail.

Then test sign-in on the subdomain with a real Telegram account.

## 10. Dev-phase notes

- The subdomain is public internet. Treat it as production for
  security: real secrets only in the server `.env`, `APP_DEBUG=false`,
  no dev accounts.
- Add a `noindex` while it is a dev host so search engines do not
  index the subdomain: cPanel File Manager, edit
  `public/robots.txt` on the server to `User-agent: *` /
  `Disallow: /`, or keep the seeded content empty until launch.
  Remove this when the real domain goes live. (Server-only edit; do
  not commit a blanket disallow to the repo.)
- Storage is shared with item-manager on the same account. Listing
  images live in `storage/app/public`; the 30-day purge keeps this
  bounded. Watch disk usage in cPanel as listings grow.
- Logs: `storage/logs/laravel.log`. Check there first when a page 500s.

## 11. Every later deploy

1. Locally: `npm run build` if frontend code changed, commit
   `public/build` with the change, push to `main` (after PR merge).
2. cPanel > Git Version Control > `etcom` > Update from Remote.
3. Deploy HEAD Commit. Migrations and caches run from `deploy.sh`.
   The untracked `.env` and `storage/` survive.

Merging a PR does not deploy. The two cPanel clicks above do.

## 12. Moving to the real domain later

1. Buy the domain, add it in cPanel Domains with document root
   `/home/thephofv/etcom/public`, run AutoSSL for it.
2. Edit the server `.env`: `APP_URL=https://YOUR-DOMAIN`, and
   `MAIL_FROM_ADDRESS` if it uses the domain.
3. `php artisan config:cache` (or press Deploy again).
4. BotFather: change the redirect URI to
   `https://YOUR-DOMAIN/auth/telegram/callback` and the trusted origin
   to `https://YOUR-DOMAIN`.
5. Redirect the subdomain to the domain (cPanel > Redirects, permanent
   301) so old links keep working.
6. Remove the dev-phase `noindex` from `public/robots.txt` on the
   server.

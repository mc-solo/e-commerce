#!/usr/bin/env bash
# ET COM cPanel deploy. Run by .cpanel.yml after cPanel Git pulls into ~/etcom,
# or by hand from the app directory: bash deploy.sh
# The untracked .env and storage/ contents survive every deploy.
set -euo pipefail

cd "$(dirname "$0")"

fail() {
    echo "DEPLOY FAILED: $1" >&2
    exit 1
}

# --- PHP binary (cPanel EasyApache names first) ---
PHP=""
for candidate in ea-php83 php83 /usr/local/bin/ea-php83 /opt/cpanel/ea-php83/root/usr/bin/php ea-php82 php82 php; do
    if command -v "$candidate" >/dev/null 2>&1; then
        PHP="$candidate"
        break
    fi
done
[ -n "$PHP" ] || fail "no PHP binary found (tried ea-php83, php83, ea-php82, php82, php). Set PHP 8.3 for the subdomain in cPanel MultiPHP Manager, then deploy again."

PHP_VERSION="$("$PHP" -r 'echo PHP_MAJOR_VERSION . "." . PHP_MINOR_VERSION;')"
"$PHP" -r 'exit(version_compare(PHP_VERSION, "8.2.0", ">=") ? 0 : 1);' \
    || fail "PHP $PHP_VERSION found at $PHP, ET COM needs PHP 8.2 or newer (8.3 preferred)."
echo "PHP: $PHP ($PHP_VERSION)"

# --- Composer ---
COMPOSER=""
if command -v composer >/dev/null 2>&1; then
    COMPOSER="composer"
elif [ -f composer.phar ]; then
    COMPOSER="$PHP composer.phar"
elif [ -f "$HOME/composer.phar" ]; then
    COMPOSER="$PHP $HOME/composer.phar"
fi
[ -n "$COMPOSER" ] || fail "composer not found. Download composer.phar from getcomposer.org into the app directory (or your home directory) with cPanel File Manager, then deploy again."
echo "Composer: $COMPOSER"

# --- Environment ---
[ -f .env ] || fail ".env is missing. Copy .env.production.example to .env, fill in the real values, then deploy again. See docs/DEPLOY.md."

# --- Dependencies and database ---
$COMPOSER install --no-dev --optimize-autoloader --no-interaction
"$PHP" artisan migrate --force

# --- Storage link (public/storage -> storage/app/public) ---
if [ ! -e public/storage ]; then
    "$PHP" artisan storage:link
fi

# --- Permissions for the web server ---
chmod -R ug+rwX storage bootstrap/cache 2>/dev/null || true

# --- Caches ---
"$PHP" artisan config:cache
"$PHP" artisan route:cache
"$PHP" artisan view:cache
"$PHP" artisan queue:restart || true

echo "Deploy done. Check https://etcom.thephoneboss.net and storage/logs if anything looks off."

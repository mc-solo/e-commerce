<?php

namespace App\Support;

/**
 * Gate for dev-only seed data: the etcom.test accounts (known shared
 * password, public repository) and the fake demo products.
 *
 * Allowed in local and testing, or anywhere SEED_DEV_DATA=true is set
 * explicitly for a throwaway dev database. Blocked in production by
 * default so a public deployment can never seed known logins.
 */
class DevSeedData
{
    public static function allowed(): bool
    {
        if (app()->environment(['local', 'testing'])) {
            return true;
        }

        return filter_var(config('app.seed_dev_data'), FILTER_VALIDATE_BOOLEAN);
    }
}

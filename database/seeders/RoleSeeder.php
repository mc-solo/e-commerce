<?php

namespace Database\Seeders;

use App\Support\Rbac;
use Illuminate\Database\Seeder;

class RoleSeeder extends Seeder
{
    /**
     * Roles admin, moderator and user with their permission sets
     * (see App\Support\Rbac). Production data: safe to run on
     * every deploy, creates no accounts. The RBAC migration does
     * the same, so migrate alone is enough; this seeder keeps
     * fresh local installs identical.
     */
    public function run()
    {
        Rbac::ensureRolesAndPermissions();
    }
}

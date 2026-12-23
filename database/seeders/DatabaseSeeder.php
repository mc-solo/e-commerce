<?php

namespace Database\Seeders;

use App\Support\DevSeedData;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     *
     * Roles and categories are production data and always seed.
     * Dev accounts and fake products seed only where DevSeedData
     * allows it (local, testing, or SEED_DEV_DATA=true).
     */
    public function run(): void
    {
        $this->call([
            RoleSeeder::class,
            CategorySeeder::class,
            SubCategorySeeder::class,
        ]);

        if (! DevSeedData::allowed()) {
            $this->command?->warn('Skipping dev accounts and fake products: not a local/testing environment and SEED_DEV_DATA is not true.');

            return;
        }

        $this->call([
            UserSeeder::class,
            ProductSeeder::class,
        ]);
    }
}

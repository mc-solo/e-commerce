<?php

namespace Database\Seeders;

use App\Models\User;
use App\Support\DevSeedData;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    /**
     * Run the database seeds.
     *
     * Known local development accounts (password: "password"):
     *   admin@etcom.test     admin
     *   moderator@etcom.test moderator
     *   user@etcom.test      user
     *   seller2@etcom.test   user (second seller for ownership tests)
     * Guarded by DevSeedData: never seeds in production unless
     * SEED_DEV_DATA=true is set explicitly for a dev database.
     */
    public function run(): void
    {
        if (! DevSeedData::allowed()) {
            $this->command?->warn('Skipping dev accounts: not a local/testing environment and SEED_DEV_DATA is not true.');

            return;
        }

        $accounts = [
            ['name' => 'ET COM Admin', 'email' => 'admin@etcom.test', 'phone_number' => '+251911000001', 'role' => 'admin'],
            ['name' => 'ET COM Moderator', 'email' => 'moderator@etcom.test', 'phone_number' => '+251911000002', 'role' => 'moderator'],
            ['name' => 'ET COM User', 'email' => 'user@etcom.test', 'phone_number' => '+251911000003', 'role' => 'user'],
            ['name' => 'ET COM Seller Two', 'email' => 'seller2@etcom.test', 'phone_number' => '+251911000004', 'role' => 'user'],
        ];

        foreach ($accounts as $account) {
            $user = User::updateOrCreate(
                ['email' => $account['email']],
                [
                    'name' => $account['name'],
                    'phone_number' => $account['phone_number'],
                    'password' => Hash::make('password'),
                    'email_verified_at' => now(),
                    'phone_verified_at' => now(),
                ]
            );

            $user->syncRoles([$account['role']]);
        }

        \Faker\Factory::create()->unique(true);
        $users = User::factory()
            ->count(10)
            ->create();

        foreach ($users as $user) {
            $user->syncRoles(['user']);
        }
    }
}

<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        \Faker\Factory::create()->unique(true); 
        $users = \App\Models\User::factory()
            ->count(10)
            ->create();

        foreach ($users as $user) {
            $user->syncRoles(rand(1, 3));
        }
    }
}

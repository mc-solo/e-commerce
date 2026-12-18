<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Combined auth flow sends OTP codes before an account exists
     * (new user) or for passwordless login (existing user), so a
     * code may belong to a destination instead of a user.
     */
    public function up(): void
    {
        Schema::table('otp_codes', function (Blueprint $table) {
            $table->foreignId('user_id')->nullable()->change();
            $table->string('purpose')->default('verification')->after('channel');
            $table->index(['destination', 'channel', 'consumed_at'], 'otp_destination_channel_idx');
        });
    }

    public function down(): void
    {
        Schema::table('otp_codes', function (Blueprint $table) {
            $table->dropIndex('otp_destination_channel_idx');
            $table->dropColumn('purpose');
            $table->foreignId('user_id')->nullable(false)->change();
        });
    }
};

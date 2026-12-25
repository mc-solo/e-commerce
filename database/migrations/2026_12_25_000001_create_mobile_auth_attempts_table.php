<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * One mobile social sign-in attempt (Telegram or Google).
     *
     * The app starts an attempt with its own PKCE code challenge,
     * opens the authorization URL in the system browser, and later
     * exchanges the attempt for a Sanctum token by proving it holds
     * the matching verifier. The provider state is stored hashed
     * and the server-side PKCE verifier is stored encrypted, so a
     * database read alone cannot finish or replay an attempt.
     * Attempts live for ten minutes and can be consumed once.
     */
    public function up(): void
    {
        Schema::create('mobile_auth_attempts', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('provider', 32)->index();
            // App PKCE challenge: base64url(sha256(app verifier)).
            $table->string('code_challenge', 64);
            // sha256 of the OIDC state sent to the provider.
            $table->string('state_hash', 64)->nullable()->index();
            // Server PKCE verifier for the provider code exchange,
            // encrypted at rest through the model cast.
            $table->text('provider_code_verifier')->nullable();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('status', 16)->default('pending')->index();
            $table->timestamp('expires_at')->index();
            $table->timestamp('consumed_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mobile_auth_attempts');
    }
};

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One mobile social sign-in attempt. See the migration and
 * App\Services\Auth\MobileAuthService for the full flow.
 *
 * Status moves pending -> complete -> consumed, or pending ->
 * failed. Expired attempts are never usable again, whatever the
 * status says.
 */
class MobileAuthAttempt extends Model
{
    use HasUuids;

    public const PROVIDER_TELEGRAM = 'telegram';

    public const PROVIDER_GOOGLE = 'google';

    /** @var list<string> */
    public const PROVIDERS = [self::PROVIDER_TELEGRAM, self::PROVIDER_GOOGLE];

    public const STATUS_PENDING = 'pending';

    public const STATUS_COMPLETE = 'complete';

    public const STATUS_FAILED = 'failed';

    public const STATUS_CONSUMED = 'consumed';

    protected $fillable = [
        'provider',
        'code_challenge',
        'state_hash',
        'provider_code_verifier',
        'user_id',
        'status',
        'expires_at',
        'consumed_at',
    ];

    protected $hidden = [
        'code_challenge',
        'state_hash',
        'provider_code_verifier',
    ];

    protected function casts(): array
    {
        return [
            // Encrypted at rest; the app key decrypts it only for
            // the provider code exchange in the callback.
            'provider_code_verifier' => 'encrypted',
            'expires_at' => 'datetime',
            'consumed_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function isExpired(): bool
    {
        return $this->expires_at === null || $this->expires_at->isPast();
    }
}

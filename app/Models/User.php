<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use App\Support\Rbac;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasApiTokens, HasFactory, Notifiable, HasRoles, SoftDeletes;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'phone_number',
        'telegram_id',
        'telegram_username',
        'googleId',
        'telegram_photo_url',
        'avatarUrl',
        'total_items_posted_so_far',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
        'google_token',
        'google_refresh_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    /**
     * Primary role as one string: admin, moderator or user.
     * The legacy master_admin role counts as admin. Accounts with
     * no role row are regular users.
     */
    public function primaryRole(): string
    {
        $names = $this->roles->pluck('name')->all();
        if (in_array(Rbac::ROLE_ADMIN, $names, true) || in_array(Rbac::LEGACY_ADMIN_ROLE, $names, true)) {
            return Rbac::ROLE_ADMIN;
        }
        if (in_array(Rbac::ROLE_MODERATOR, $names, true)) {
            return Rbac::ROLE_MODERATOR;
        }

        return Rbac::ROLE_USER;
    }

    /** @return list<string> Role names, legacy name normalized. */
    public function normalizedRoleNames(): array
    {
        $names = $this->roles->pluck('name')
            ->map(fn (string $name) => Rbac::normalizeRoleName($name))
            ->unique()->values()->all();

        return $names !== [] ? $names : [Rbac::ROLE_USER];
    }

    public function isAdmin(): bool
    {
        return $this->primaryRole() === Rbac::ROLE_ADMIN;
    }

    public function isModerator(): bool
    {
        return $this->primaryRole() === Rbac::ROLE_MODERATOR;
    }

    /** Staff = admin or moderator. */
    public function isStaff(): bool
    {
        return $this->isAdmin() || $this->isModerator();
    }

    public function isSuspended(): bool
    {
        return $this->suspended_at !== null;
    }

    /**
     * Permission check used by every moderation and admin
     * endpoint. Honours seeded Spatie permissions and, as a
     * fallback for legacy or unseeded installs, the permission
     * set the account primary role implies (see App\Support\Rbac).
     */
    public function canDo(string $permission): bool
    {
        if ($this->checkPermissionTo($permission)) {
            return true;
        }

        return in_array($permission, Rbac::permissionsForRole($this->primaryRole()), true);
    }

    /**
     * @return list<string> Effective permission names for auth
     * payloads: seeded permissions plus the role-implied set.
     */
    public function permissionNames(): array
    {
        $seeded = $this->getPermissionNames()->all();
        $implied = Rbac::permissionsForRole($this->primaryRole());
        $all = array_values(array_unique(array_merge($implied, $seeded)));
        // Stable order: the canonical Rbac order first.
        $ordered = array_values(array_intersect(Rbac::allPermissions(), $all));
        $extra = array_values(array_diff($all, $ordered));

        return array_merge($ordered, $extra);
    }

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'phone_verified_at' => 'datetime',
            'telegram_linked_at' => 'datetime',
            'suspended_at' => 'datetime',
            'last_warned_at' => 'datetime',
            'warning_count' => 'integer',
            'password' => 'hashed',
        ];
    }


    // yup that's right, users can post multiple items i.e, produts
    public function products()
    {
        return $this->hasMany(Product::class);
    }

    public function watchlistProducts()
    {
        return $this->belongsToMany(Product::class, 'watchlist_items')->withTimestamps();
    }
    /**
     * Display avatar: a user-set avatar wins, otherwise the
     * Telegram profile picture. Null means show initials.
     */
    protected function avatarUrl(): Attribute
    {
        return Attribute::get(
            fn () => $this->attributes['avatarUrl'] ?? $this->telegram_photo_url
        );
    }

    public function hasPassword(): bool
    {
        return filled($this->password);
    }

    /**
     * Either a verified email or a verified phone number is enough
     * to use the protected parts of the marketplace.
     */
    public function hasVerifiedContact(): bool
    {
        return $this->email_verified_at !== null || $this->phone_verified_at !== null;
    }

    public function otpCodes()
    {
        return $this->hasMany(OtpCode::class);
    }


    public function reportsMade()
    {
        return $this->hasMany(Report::class, 'reporter_id');
    }

    public function reportsAgainst()
    {
        return $this->hasMany(Report::class, 'reported_user_id');
    }
}

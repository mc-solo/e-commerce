<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Spatie\Permission\Models\Role;
use Laravel\Sanctum\HasApiTokens;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasApiTokens, HasFactory, Notifiable, HasRoles;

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
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    /** Staff = any role other than the regular 'user' role. */
    public function isStaff(): bool
    {
        return $this->roles()->where('name', '!=', 'user')->exists();
    }

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'phone_verified_at' => 'datetime',
            'telegram_linked_at' => 'datetime',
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

    public function hasRole(string $role): bool
    {
        return $this->role === $role;
    }
}

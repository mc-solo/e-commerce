<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class ProductImage extends Model
{
    use HasFactory;

    protected $fillable = [
        'product_id',
        'path',
        'thumb_path',
        'medium_path',
        'position',
        'is_primary',
    ];

    protected $appends = ['url', 'thumb_url', 'medium_url'];

    protected $casts = [
        'is_primary' => 'boolean',
    ];

    /**
     * Disk product images live on. "public" locally, "r2" (Cloudflare R2
     * behind a CDN custom domain) in production via IMAGE_DISK.
     */
    public static function disk(): string
    {
        $disk = config('filesystems.image_disk', 'public');

        // R2 selected but not configured yet (missing key, secret,
        // bucket or endpoint): fall back to the local public disk so
        // posting keeps working instead of erroring. Once every R2
        // value is set, images go to R2 automatically.
        if ($disk === 'r2') {
            $r2 = config('filesystems.disks.r2', []);
            foreach (['key', 'secret', 'bucket', 'endpoint'] as $required) {
                if (empty($r2[$required])) {
                    return 'public';
                }
            }
        }

        return $disk;
    }

    public static function urlFor(?string $path): ?string
    {
        if (! $path) {
            return null;
        }

        // Seeded placeholder rows may hold absolute or missing paths;
        // pass absolute URLs through and let the frontend fall back.
        if (str_starts_with($path, 'http://') || str_starts_with($path, 'https://')) {
            return $path;
        }

        return Storage::disk(self::disk())->url($path);
    }

    public function getUrlAttribute(): ?string
    {
        return self::urlFor($this->path);
    }

    public function getThumbUrlAttribute(): ?string
    {
        return self::urlFor($this->thumb_path ?: $this->path);
    }

    public function getMediumUrlAttribute(): ?string
    {
        return self::urlFor($this->medium_path ?: $this->path);
    }

    public function product()
    {
        return $this->belongsTo(Product::class, 'product_id', 'id');
    }
}

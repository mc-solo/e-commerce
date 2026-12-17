<?php

namespace App\Models;

use Illuminate\Support\Facades\Cache;
use App\Models\ProductImage;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Product extends Model
{
    use HasFactory;
    protected $appends = ['image_url'];

    protected $fillable = [
        'user_id',
        // 'condition',
        'location',
        'title',
        'subcategory_id',
        'brand',
        'price',
        'description',
        'stock_quantity',
        'is_active',
        'rating',
        'rating_count'
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
    public function images()
    {
        return $this->hasMany(ProductImage::class);
    }
    public function subcategory()
    {
        return $this->belongsTo(Subcategory::class);
    }
    public function subcategories()
    {
        return $this->belongsToMany(Subcategory::class);
    }
    public function getImageUrlAttribute(): ?string
    {
        $image = $this->primaryImage()->first();

        return $image
            ? Storage::url($image->path)
            : null;
    }
    // get only primary thumbnail image
    public function primaryImage()
    {
        return $this->hasOne(ProductImage::class, 'product_id', 'id')->where('is_primary', true);
    }

    protected static function  booted()
    {

        static::saved(function ($product) {
            Cache::tags(['products'])->flush();
        });

        static::deleted(function ($product) {
            Cache::tags(['products'])->flush();
        });
    }
}

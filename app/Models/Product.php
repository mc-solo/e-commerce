<?php

namespace App\Models;

use App\Models\ProductImage;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class Product extends Model
{
    use HasFactory;
    protected $appends = ['image_url'];

    // protected $casts = [
    //     'images' => 'array',
        
    // ];

    protected $fillable = [
        'user_id',
        'condition',
        'location',
        'title',
        'category',
        'brand',
        'price',
        'description',
        'stock_quantity',
        'is_active',
        'rating',
        'rating_count'
    ];

    public function user(){
        return $this->belongsTo(User::class);
    }
    public function images(){
        return $this->hasMany(ProductImage::class );
    }

    public function getImageUrlAttribute(): ?string {
        $image = $this->primaryImage()->first();

        return $image
         ? Storage::url($image->path)
         : null;
    }
    // get only primary thumbnail image
    public function primaryImage(){
        return $this->hasOne(ProductImage::class, 'product_id', 'id')->where('is_primary', true);
    }

}

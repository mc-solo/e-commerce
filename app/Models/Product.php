<?php

namespace App\Models;

use App\Models\ProductImage;
use Illuminate\Database\Eloquent\Model;

class Product extends Model
{
    protected $appends = ['image_url'];

    protected $casts = [
        'images' => 'array',
        
    ];

    protected $fillable = [
        'title',
        'category_id',
        'brand',
        'price',
        'description',
        'image_url',
        'stock_quantity',
        'is_active',
        'rating',
        'rating_count'
    ];

    public function user(){
        return $this->belongsTo(User::class);
    }
    public function images(){
        return $this->hasMany(ProductImage::class);
    }

}

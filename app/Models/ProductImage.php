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
        'position',
        'is_primary',
    ];

    protected $appends = ['url'];

    public function getUrlAttribute() {
        return Storage::url($this->path);
    }

    public function product()
    {
        return $this->belongsTo(Product::class, 'product_id', 'id');
    }
}

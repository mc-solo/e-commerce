<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Comment extends Model
{
    protected $fillable = [
        'product_id',
        'user_id',
        'comments',
    ];

// idk if i should related the comments with specific users on my table
    // public function user() {
    //     return $this->belongsTo(User::class);
    // }

    public function product() {
        return $this->belognsTo(Product::class);
    }
}

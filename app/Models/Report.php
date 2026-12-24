<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Report extends Model
{
    public const STATUSES = ['open', 'reviewing', 'resolved', 'dismissed'];

    protected $fillable = [
        'reporter_id', 'product_id', 'reported_user_id',
        'reason', 'details', 'status',
        'reviewed_by', 'reviewed_at', 'resolution',
    ];

    protected $casts = [
        'reviewed_at' => 'datetime',
    ];

    public function reporter()
    {
        return $this->belongsTo(User::class, 'reporter_id');
    }

    public function product()
    {
        return $this->belongsTo(Product::class)->withTrashed();
    }

    public function reportedUser()
    {
        return $this->belongsTo(User::class, 'reported_user_id')->withTrashed();
    }

    public function reviewer()
    {
        return $this->belongsTo(User::class, 'reviewed_by')->withTrashed();
    }
}

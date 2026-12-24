<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * One row per moderation or admin action. Written by the action
 * itself (see App\Support\Moderation), never by the client, so
 * the log cannot be skipped by calling a different endpoint.
 */
class AuditLog extends Model
{
    protected $fillable = [
        'actor_id', 'action', 'subject_type', 'subject_id',
        'reason', 'metadata',
    ];

    protected $casts = [
        'metadata' => 'array',
    ];

    public function actor()
    {
        return $this->belongsTo(User::class, 'actor_id')->withTrashed();
    }

    public static function record(?User $actor, string $action, ?Model $subject = null, ?string $reason = null, array $metadata = []): self
    {
        return self::create([
            'actor_id' => $actor?->id,
            'action' => $action,
            'subject_type' => $subject ? class_basename($subject) : null,
            'subject_id' => $subject?->getKey(),
            'reason' => $reason,
            'metadata' => $metadata !== [] ? $metadata : null,
        ]);
    }
}

<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** User shape for moderation and admin user lists. */
class StaffUserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone_number' => $this->phone_number,
            'avatar_url' => $this->avatar_url,
            'role' => $this->primaryRole(),
            'roles' => $this->normalizedRoleNames(),
            'is_suspended' => $this->isSuspended(),
            'suspended_at' => $this->suspended_at?->toIso8601String(),
            'suspension_reason' => $this->suspension_reason,
            'warning_count' => (int) ($this->warning_count ?? 0),
            'last_warned_at' => $this->last_warned_at?->toIso8601String(),
            'listings_count' => $this->whenCounted('products'),
            'deleted_at' => $this->deleted_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}

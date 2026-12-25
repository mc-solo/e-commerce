<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone_number' => $this->phone_number,
            'email_verified_at' => $this->email_verified_at?->toIso8601String(),
            'phone_verified_at' => $this->phone_verified_at?->toIso8601String(),
            'is_verified' => $this->hasVerifiedContact(),
            'telegram_username' => $this->telegram_username,
            'telegram_photo_url' => $this->telegram_photo_url,
            'has_telegram' => $this->telegram_id !== null,
            'has_google' => $this->googleId !== null,
            'avatar_url' => $this->avatar_url,
            'role' => $this->primaryRole(),
            'roles' => $this->normalizedRoleNames(),
            'permissions' => $this->permissionNames(),
            'is_suspended' => $this->isSuspended(),
            'suspension_reason' => $this->suspension_reason,
            'warning_count' => (int) ($this->warning_count ?? 0),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}

<?php

namespace App\Policies;

use App\Models\Product;
use App\Models\User;

/**
 * Owners manage their own listings. Staff never edit another
 * seller listing; they moderate it (hide, remove, restore) or,
 * for admins, feature, force-delete and restore trashed rows.
 */
class ProductPolicy
{
    public function update(User $user, Product $product): bool
    {
        return $user->id === $product->user_id && $user->canDo('listings.update-own');
    }

    public function delete(User $user, Product $product): bool
    {
        return $user->id === $product->user_id && $user->canDo('listings.delete-own');
    }

    public function markSold(User $user, Product $product): bool
    {
        return $user->id === $product->user_id && $user->canDo('listings.mark-sold-own');
    }

    public function moderate(User $user, Product $product): bool
    {
        return $user->canDo('listings.moderate');
    }

    public function feature(User $user, Product $product): bool
    {
        return $user->canDo('listings.feature');
    }

    public function restore(User $user, Product $product): bool
    {
        return $user->canDo('listings.restore');
    }

    public function forceDelete(User $user, Product $product): bool
    {
        return $user->canDo('listings.force-delete');
    }
}

<?php

namespace App\Policies;

use App\Models\User;
use App\Support\Moderation;

/**
 * Staff protection lives here and in App\Support\Moderation:
 * moderators act on regular users only, admins cannot be
 * moderated, and nobody moderates their own account.
 */
class UserPolicy
{
    public function warn(User $actor, User $target): bool
    {
        return $actor->canDo('users.warn') && $this->canActOn($actor, $target);
    }

    public function suspend(User $actor, User $target): bool
    {
        return $actor->canDo('users.suspend') && $this->canActOn($actor, $target);
    }

    public function manageRoles(User $actor, ?User $target = null): bool
    {
        return $actor->canDo('users.manage-roles');
    }

    public function delete(User $actor, User $target): bool
    {
        return $actor->canDo('users.delete') && $actor->id !== $target->id;
    }

    public function restore(User $actor, User $target): bool
    {
        return $actor->canDo('users.restore');
    }

    public function forceDelete(User $actor, User $target): bool
    {
        return $actor->canDo('users.delete') && $actor->id !== $target->id;
    }

    private function canActOn(User $actor, User $target): bool
    {
        try {
            Moderation::assertCanActOnUser($actor, $target);

            return true;
        } catch (\Symfony\Component\HttpKernel\Exception\HttpException) {
            return false;
        }
    }
}

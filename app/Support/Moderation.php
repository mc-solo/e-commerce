<?php

namespace App\Support;

use App\Models\AuditLog;
use App\Models\Product;
use App\Models\Report;
use App\Models\User;
use Illuminate\Validation\ValidationException;

/**
 * Shared moderation and admin actions for the API and the web UI,
 * so both enforce the same rules and write the same audit rows.
 * Callers check the permission first; this class checks the
 * target rules (for example a moderator may only act on regular
 * users) and performs the change plus its audit entry.
 */
class Moderation
{
    public static function hideListing(User $actor, Product $product, string $reason): Product
    {
        return self::setModerationStatus($actor, $product, 'hidden', $reason, 'listing.hidden');
    }

    public static function removeListing(User $actor, Product $product, string $reason): Product
    {
        return self::setModerationStatus($actor, $product, 'removed', $reason, 'listing.removed');
    }

    public static function restoreListing(User $actor, Product $product, ?string $reason = null): Product
    {
        return self::setModerationStatus($actor, $product, 'visible', $reason, 'listing.restored');
    }

    private static function setModerationStatus(User $actor, Product $product, string $status, ?string $reason, string $action): Product
    {
        $previous = $product->moderation_status;
        $product->forceFill([
            'moderation_status' => $status,
            'moderation_reason' => $status === 'visible' ? null : $reason,
            'moderated_by' => $actor->id,
            'moderated_at' => now(),
        ])->save();

        AuditLog::record($actor, $action, $product, $reason, [
            'from' => $previous,
            'to' => $status,
            'title' => $product->title,
            'owner_id' => $product->user_id,
        ]);

        return $product->refresh();
    }

    /**
     * Soft delete a listing (issue #92). The owner deleting their
     * own ad is a plain delete; an admin deleting another seller
     * ad is audit-logged so the removal can be traced. Callers
     * check owner-or-admin first. The row and its public_id stay
     * reserved and the public URL answers 410 Gone.
     */
    public static function deleteListing(User $actor, Product $product): void
    {
        $isAdminDelete = $actor->isAdmin() && $actor->id !== $product->user_id;
        $title = $product->title;
        $ownerId = $product->user_id;

        $product->delete();

        if ($isAdminDelete) {
            AuditLog::record($actor, 'listing.deleted', $product, null, [
                'title' => $title,
                'owner_id' => $ownerId,
                'admin' => true,
            ]);
        }
    }

    public static function reviewReport(User $actor, Report $report, string $status, ?string $resolution = null): Report
    {
        $report->forceFill([
            'status' => $status,
            'resolution' => $resolution ?? $report->resolution,
            'reviewed_by' => $actor->id,
            'reviewed_at' => now(),
        ])->save();

        AuditLog::record($actor, 'report.reviewed', $report, $resolution, [
            'status' => $status,
            'product_id' => $report->product_id,
            'reported_user_id' => $report->reported_user_id,
        ]);

        return $report->refresh();
    }

    /**
     * A moderator may only warn or suspend regular users. Admins
     * may act on moderators too, but nobody suspends an admin
     * through moderation; role changes are the admin path.
     */
    public static function assertCanActOnUser(User $actor, User $target): void
    {
        if ($actor->id === $target->id) {
            abort(403, 'You cannot moderate your own account.');
        }
        if ($target->isAdmin()) {
            abort(403, 'Admin accounts cannot be moderated.');
        }
        if (! $actor->isAdmin() && $target->isStaff()) {
            abort(403, 'Moderators can only act on regular users.');
        }
    }

    public static function warnUser(User $actor, User $target, string $reason): User
    {
        self::assertCanActOnUser($actor, $target);

        $target->forceFill([
            'warning_count' => (int) $target->warning_count + 1,
            'last_warned_at' => now(),
        ])->save();

        AuditLog::record($actor, 'user.warned', $target, $reason, [
            'warning_count' => (int) $target->warning_count,
        ]);

        return $target->refresh();
    }

    public static function suspendUser(User $actor, User $target, string $reason): User
    {
        self::assertCanActOnUser($actor, $target);

        $target->forceFill([
            'suspended_at' => now(),
            'suspension_reason' => $reason,
            'suspended_by' => $actor->id,
        ])->save();

        // Revoke API tokens at once. The web session stays so the
        // account can still browse and see the suspension notice;
        // the suspended middleware blocks writes there.
        $target->tokens()->delete();

        AuditLog::record($actor, 'user.suspended', $target, $reason);

        return $target->refresh();
    }

    public static function unsuspendUser(User $actor, User $target, ?string $reason = null): User
    {
        self::assertCanActOnUser($actor, $target);

        $target->forceFill([
            'suspended_at' => null,
            'suspension_reason' => null,
            'suspended_by' => null,
        ])->save();

        AuditLog::record($actor, 'user.unsuspended', $target, $reason);

        return $target->refresh();
    }

    /**
     * Change a target account to exactly one role. The last admin
     * cannot be demoted, including by themselves.
     */
    public static function setUserRole(User $actor, User $target, string $role): User
    {
        $role = Rbac::normalizeRoleName($role);
        if (! in_array($role, Rbac::ROLES, true)) {
            throw ValidationException::withMessages([
                'role' => ['Role must be admin, moderator or user.'],
            ]);
        }

        if ($target->isAdmin() && $role !== Rbac::ROLE_ADMIN && self::adminCount() <= 1) {
            throw ValidationException::withMessages([
                'role' => ['The last admin cannot be demoted. Promote another admin first.'],
            ]);
        }

        $previous = $target->primaryRole();
        Rbac::ensureRolesAndPermissions();
        $target->syncRoles([$role]);

        AuditLog::record($actor, 'user.role_changed', $target, null, [
            'from' => $previous,
            'to' => $role,
        ]);

        return $target->refresh();
    }

    public static function adminCount(): int
    {
        return User::query()
            ->whereHas('roles', fn ($q) => $q->whereIn('name', [Rbac::ROLE_ADMIN, Rbac::LEGACY_ADMIN_ROLE]))
            ->count();
    }

    /** Guard for admin delete paths: never remove the last admin. */
    public static function assertNotLastAdmin(User $target, string $field = 'user'): void
    {
        if ($target->isAdmin() && self::adminCount() <= 1) {
            throw ValidationException::withMessages([
                $field => ['The last admin cannot be deleted. Promote another admin first.'],
            ]);
        }
    }
}

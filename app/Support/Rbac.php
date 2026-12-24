<?php

namespace App\Support;

use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * Single source of truth for roles and permissions (issue #71).
 *
 * Roles: admin, moderator, user. The legacy master_admin role was
 * renamed to admin by migration; code stays tolerant of the old
 * name so a not-yet-migrated or partially seeded install still
 * treats those accounts as admins.
 *
 * Permission checks in controllers and policies use permission
 * names. User::canDo() also honours the role hierarchy below as a
 * fallback, so an account whose role exists but whose permission
 * rows were never seeded (legacy master_admin, hand-created role)
 * still gets exactly the access its role implies, no more.
 */
class Rbac
{
    public const ROLE_ADMIN = 'admin';

    public const ROLE_MODERATOR = 'moderator';

    public const ROLE_USER = 'user';

    public const LEGACY_ADMIN_ROLE = 'master_admin';

    public const ROLES = [self::ROLE_ADMIN, self::ROLE_MODERATOR, self::ROLE_USER];

    /** Permissions every signed-in account has. */
    public const USER_PERMISSIONS = [
        'listings.create',
        'listings.update-own',
        'listings.delete-own',
        'listings.mark-sold-own',
        'watchlist.manage',
        'profile.update-own',
        'reports.create',
    ];

    /** Extra permissions moderators get on top of user permissions. */
    public const MODERATOR_PERMISSIONS = [
        'reports.review',
        'listings.moderate',
        'users.warn',
        'users.suspend',
        'archived.view-metadata',
    ];

    /** Extra permissions admins get on top of moderator permissions. */
    public const ADMIN_PERMISSIONS = [
        'users.manage-roles',
        'users.delete',
        'users.restore',
        'listings.force-delete',
        'listings.restore',
        'categories.manage',
        'settings.manage',
        'listings.feature',
        'announcements.manage',
        'analytics.view',
        'archived.view-full',
        'audit.view',
    ];

    /** @return list<string> All permissions for a primary role name. */
    public static function permissionsForRole(string $role): array
    {
        return match (self::normalizeRoleName($role)) {
            self::ROLE_ADMIN => array_merge(self::USER_PERMISSIONS, self::MODERATOR_PERMISSIONS, self::ADMIN_PERMISSIONS),
            self::ROLE_MODERATOR => array_merge(self::USER_PERMISSIONS, self::MODERATOR_PERMISSIONS),
            default => self::USER_PERMISSIONS,
        };
    }

    /** @return list<string> Every permission name in the system. */
    public static function allPermissions(): array
    {
        return self::permissionsForRole(self::ROLE_ADMIN);
    }

    /** Map the legacy role name onto the current one. */
    public static function normalizeRoleName(?string $role): string
    {
        return $role === self::LEGACY_ADMIN_ROLE ? self::ROLE_ADMIN : (string) $role;
    }

    /**
     * Create the three roles and all permissions if missing and
     * sync each role to exactly its permission set. Safe to run
     * repeatedly (migration, seeder, production deploys). Does not
     * create any user account.
     */
    public static function ensureRolesAndPermissions(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        foreach (self::allPermissions() as $name) {
            Permission::firstOrCreate(['name' => $name, 'guard_name' => 'web']);
        }

        foreach (self::ROLES as $roleName) {
            $role = Role::firstOrCreate(['name' => $roleName, 'guard_name' => 'web']);
            $role->syncPermissions(self::permissionsForRole($roleName));
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
}

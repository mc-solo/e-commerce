<?php

use App\Support\Rbac;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * RBAC and moderation (issue #71).
 *
 * - Renames the legacy master_admin role to admin, merging
 *   assignments when an admin role already exists. RoleSeeder
 *   then creates and syncs roles and permissions; it is
 *   production-safe and seeds no accounts.
 * - Adds suspension and soft deletes to users, moderation and
 *   sold/featured state to products, and the reports,
 *   audit_logs, platform_settings and announcements tables.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->timestamp('suspended_at')->nullable()->index();
            $table->text('suspension_reason')->nullable();
            $table->unsignedBigInteger('suspended_by')->nullable()->index();
            $table->unsignedInteger('warning_count')->default(0);
            $table->timestamp('last_warned_at')->nullable();
            $table->softDeletes();
        });

        Schema::table('products', function (Blueprint $table) {
            // visible | hidden | removed. Hidden and removed leave
            // public browse; removed is not a soft delete so a
            // moderator or admin restore can bring it back.
            $table->string('moderation_status', 20)->default('visible')->index();
            $table->text('moderation_reason')->nullable();
            $table->unsignedBigInteger('moderated_by')->nullable()->index();
            $table->timestamp('moderated_at')->nullable();
            $table->timestamp('sold_at')->nullable()->index();
            $table->boolean('is_featured')->default(false)->index();
            $table->timestamp('featured_at')->nullable();
        });

        Schema::create('reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('reporter_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('reported_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('reason');
            $table->text('details')->nullable();
            // open | reviewing | resolved | dismissed
            $table->string('status', 20)->default('open')->index();
            $table->unsignedBigInteger('reviewed_by')->nullable()->index();
            $table->timestamp('reviewed_at')->nullable();
            $table->text('resolution')->nullable();
            $table->timestamps();
        });

        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('actor_id')->nullable()->index();
            $table->string('action')->index();
            $table->string('subject_type')->nullable();
            $table->unsignedBigInteger('subject_id')->nullable()->index();
            $table->text('reason')->nullable();
            $table->json('metadata')->nullable();
            $table->timestamps();
        });

        Schema::create('platform_settings', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique();
            $table->text('value')->nullable();
            $table->timestamps();
        });

        Schema::create('announcements', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->text('body');
            $table->boolean('is_active')->default(true)->index();
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->unsignedBigInteger('created_by')->nullable()->index();
            $table->timestamps();
        });

        $this->normalizeAdminRole();
        // Roles and permissions are created and synced by
        // RoleSeeder (production-safe, no accounts). Permission
        // checks also honour the role hierarchy, so access is
        // correct between migrate and the seeder run.
    }

    /**
     * master_admin becomes admin. When both exist, assignments and
     * role permissions move to admin (duplicates dropped) and the
     * legacy role row is removed.
     */
    private function normalizeAdminRole(): void
    {
        if (! Schema::hasTable('roles')) {
            return;
        }

        $legacy = DB::table('roles')->where('name', Rbac::LEGACY_ADMIN_ROLE)->first();
        if (! $legacy) {
            return;
        }

        $admin = DB::table('roles')->where('name', Rbac::ROLE_ADMIN)->first();
        if (! $admin) {
            DB::table('roles')->where('id', $legacy->id)->update(['name' => Rbac::ROLE_ADMIN]);

            return;
        }

        if (Schema::hasTable('model_has_roles')) {
            $alreadyAdmin = DB::table('model_has_roles')
                ->where('role_id', $admin->id)
                ->get(['model_type', 'model_id'])
                ->map(fn ($row) => $row->model_type.'#'.$row->model_id)
                ->all();

            $legacyRows = DB::table('model_has_roles')->where('role_id', $legacy->id)->get();
            foreach ($legacyRows as $row) {
                        $key = $row->model_type.'#'.$row->model_id;
                        if (in_array($key, $alreadyAdmin, true)) {
                            DB::table('model_has_roles')
                                ->where('role_id', $row->role_id)
                                ->where('model_type', $row->model_type)
                                ->where('model_id', $row->model_id)
                                ->delete();
                        } else {
                            DB::table('model_has_roles')
                                ->where('role_id', $row->role_id)
                                ->where('model_type', $row->model_type)
                                ->where('model_id', $row->model_id)
                                ->update(['role_id' => $admin->id]);
                        }
            }
        }

        if (Schema::hasTable('role_has_permissions')) {
            $adminPermissions = DB::table('role_has_permissions')
                ->where('role_id', $admin->id)->pluck('permission_id')->all();
            DB::table('role_has_permissions')->where('role_id', $legacy->id)
                ->whereIn('permission_id', $adminPermissions)->delete();
            DB::table('role_has_permissions')->where('role_id', $legacy->id)
                ->update(['role_id' => $admin->id]);
        }

        DB::table('roles')->where('id', $legacy->id)->delete();
    }

    public function down(): void
    {
        Schema::dropIfExists('announcements');
        Schema::dropIfExists('platform_settings');
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('reports');

        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn([
                'moderation_status', 'moderation_reason', 'moderated_by',
                'moderated_at', 'sold_at', 'is_featured', 'featured_at',
            ]);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'suspended_at', 'suspension_reason', 'suspended_by',
                'warning_count', 'last_warned_at', 'deleted_at',
            ]);
        });

        // Roles and permissions stay: renaming admin back to
        // master_admin would break accounts promoted since.
    }
};

<?php

namespace App\Http\Controllers\Moderator;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\Report;
use App\Models\User;
use App\Support\Analytics;
use App\Support\Moderation;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

/**
 * Moderator dashboard and the shared moderation queue (admins
 * use the same queue). Actions mirror the moderation API and
 * are audit-logged by App\Support\Moderation.
 */
class ModeratorController extends Controller
{
    public function dashboard(Request $request)
    {
        if (! $request->user()->canDo('reports.review')) {
            abort(403, 'Forbidden access');
        }

        return Inertia::render('Moderator/dashboard', [
            'queue' => Analytics::moderationQueue(),
            'recent_reports' => Report::with(['reporter', 'product', 'reportedUser'])
                ->whereIn('status', ['open', 'reviewing'])
                ->latest()->limit(5)->get()
                ->map(fn (Report $report) => $this->reportPayload($report))->all(),
        ]);
    }

    public function queue(Request $request)
    {
        if (! $request->user()->canDo('reports.review')) {
            abort(403, 'Forbidden access');
        }

        $status = $request->input('status');
        $reports = Report::with(['reporter', 'product', 'reportedUser'])
            ->when(in_array($status, Report::STATUSES, true), fn ($q) => $q->where('status', $status))
            ->latest()
            ->paginate(15)
            ->withQueryString()
            ->through(fn (Report $report) => $this->reportPayload($report));

        $q = trim((string) $request->input('q', ''));
        $usersQuery = User::with('roles')->withCount('products')
            ->when($q !== '', fn ($query) => $query->where(fn ($w) => $w
                ->where('name', 'like', "%{$q}%")
                ->orWhere('email', 'like', "%{$q}%")
                ->orWhere('phone_number', 'like', "%{$q}%")));
        if (! $request->user()->isAdmin()) {
            $usersQuery->whereDoesntHave('roles', fn ($r) => $r->whereIn('name', ['admin', 'master_admin', 'moderator']));
        }
        $users = $usersQuery->latest()->limit(20)->get()
            ->map(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone_number' => $user->phone_number,
                'role' => $user->primaryRole(),
                'is_suspended' => $user->isSuspended(),
                'suspension_reason' => $user->suspension_reason,
                'warning_count' => (int) $user->warning_count,
                'products_count' => $user->products_count,
            ])->all();

        $moderated = Product::query()
            ->where('moderation_status', '!=', 'visible')
            ->latest('moderated_at')->limit(20)
            ->get(['id', 'title', 'slug', 'moderation_status', 'moderation_reason', 'moderated_at', 'user_id'])
            ->map(fn (Product $product) => [
                'id' => $product->id,
                'title' => $product->title,
                'url' => $product->url,
                'moderation_status' => $product->moderation_status,
                'moderation_reason' => $product->moderation_reason,
                'moderated_at' => $product->moderated_at?->toIso8601String(),
            ])->all();

        return Inertia::render('Moderator/queue', [
            'reports' => $reports,
            'status' => in_array($status, Report::STATUSES, true) ? $status : null,
            'users' => $users,
            'q' => $q,
            'moderated_listings' => $moderated,
            'summary' => Analytics::moderationQueue(),
        ]);
    }

    public function updateReport(Request $request, Report $report)
    {
        if (! $request->user()->canDo('reports.review')) {
            abort(403, 'Forbidden access');
        }
        $validated = $request->validate([
            'status' => ['required', Rule::in(Report::STATUSES)],
            'resolution' => ['nullable', 'string', 'max:2000'],
        ]);
        Moderation::reviewReport($request->user(), $report, $validated['status'], $validated['resolution'] ?? null);

        return back()->with('success', 'Report updated.');
    }

    public function hideProduct(Request $request, Product $product)
    {
        return $this->moderateProduct($request, $product, 'hide');
    }

    public function removeProduct(Request $request, Product $product)
    {
        return $this->moderateProduct($request, $product, 'remove');
    }

    public function restoreProduct(Request $request, Product $product)
    {
        return $this->moderateProduct($request, $product, 'restore');
    }

    private function moderateProduct(Request $request, Product $product, string $action)
    {
        if (! $request->user()->canDo('listings.moderate')) {
            abort(403, 'Forbidden access');
        }
        $validated = $request->validate([
            'reason' => [$action === 'restore' ? 'nullable' : 'required', 'string', 'max:2000'],
        ]);

        match ($action) {
            'hide' => Moderation::hideListing($request->user(), $product, $validated['reason']),
            'remove' => Moderation::removeListing($request->user(), $product, $validated['reason']),
            default => Moderation::restoreListing($request->user(), $product, $validated['reason'] ?? null),
        };

        return back()->with('success', 'Listing updated.');
    }

    public function warnUser(Request $request, User $user)
    {
        if (! $request->user()->canDo('users.warn')) {
            abort(403, 'Forbidden access');
        }
        $validated = $request->validate(['reason' => ['required', 'string', 'max:2000']]);
        Moderation::warnUser($request->user(), $user, $validated['reason']);

        return back()->with('success', 'User warned.');
    }

    public function suspendUser(Request $request, User $user)
    {
        if (! $request->user()->canDo('users.suspend')) {
            abort(403, 'Forbidden access');
        }
        $validated = $request->validate(['reason' => ['required', 'string', 'max:2000']]);
        Moderation::suspendUser($request->user(), $user, $validated['reason']);

        return back()->with('success', 'User suspended.');
    }

    public function unsuspendUser(Request $request, User $user)
    {
        if (! $request->user()->canDo('users.suspend')) {
            abort(403, 'Forbidden access');
        }
        Moderation::unsuspendUser($request->user(), $user);

        return back()->with('success', 'User unsuspended.');
    }

    private function reportPayload(Report $report): array
    {
        return [
            'id' => $report->id,
            'reason' => $report->reason,
            'details' => $report->details,
            'status' => $report->status,
            'resolution' => $report->resolution,
            'created_at' => $report->created_at?->toIso8601String(),
            'reporter' => $report->reporter ? ['id' => $report->reporter->id, 'name' => $report->reporter->name] : null,
            'product' => $report->product ? [
                'id' => $report->product->id,
                'title' => $report->product->title,
                'url' => $report->product->url,
                'moderation_status' => $report->product->moderation_status ?? 'visible',
            ] : null,
            'reported_user' => $report->reportedUser ? [
                'id' => $report->reportedUser->id,
                'name' => $report->reportedUser->name,
                'role' => $report->reportedUser->primaryRole(),
                'is_suspended' => $report->reportedUser->isSuspended(),
                'warning_count' => (int) $report->reportedUser->warning_count,
            ] : null,
        ];
    }
}

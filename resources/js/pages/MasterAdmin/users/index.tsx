import { useConfirmDialog } from '@/components/confirm-dialog';
import { StaffPageHeader, StatusBadge, inputClass, labelClass } from '@/components/staff-ui';
import MasterAppLayout from '@/layouts/master-app-layout';
import { type HomePageProps } from '@/types';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { Search, Trash2, Users } from 'lucide-react';
import { useState } from 'react';

/**
 * Admin user management: create accounts, promote or demote
 * moderators and admins, soft delete, restore, permanently
 * delete. The server blocks demoting or deleting the last
 * admin and audit-logs every change.
 */
export default function UsersIndex({ users, q = '' }: HomePageProps) {
    const [search, setSearch] = useState(q);
    const { confirm } = useConfirmDialog();
    const form = useForm({
        name: '',
        email: '',
        phone_number: '',
        password: '',
        role: 'user',
    });

    const createUser = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/users', { preserveScroll: true, onSuccess: () => form.reset() });
    };

    return (
        <MasterAppLayout>
            <Head title="Users" />
            <div className="w-full space-y-6 p-4 md:p-8">
                <StaffPageHeader icon={Users} title="Users" subtitle="Create accounts and manage admin, moderator and regular user roles." />

                <form
                    className="relative max-w-md"
                    onSubmit={(e) => {
                        e.preventDefault();
                        router.get('/users', { q: search }, { preserveState: true });
                    }}
                >
                    <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                    <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email or phone" className={`${inputClass} rounded-full pl-10`} />
                </form>

                <div className="border-border bg-card overflow-x-auto rounded-2xl border">
                    <table className="w-full min-w-[920px] text-left text-sm">
                        <thead>
                            <tr className="border-border text-muted-foreground border-b text-[11px] tracking-[0.14em] uppercase">
                                <th className="px-4 py-3 font-semibold">User</th>
                                <th className="px-4 py-3 font-semibold">Role</th>
                                <th className="px-4 py-3 font-semibold">Listings</th>
                                <th className="px-4 py-3 font-semibold">State</th>
                                <th className="px-4 py-3 font-semibold">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.data.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="text-muted-foreground px-4 py-8 text-center">
                                        No users match.
                                    </td>
                                </tr>
                            )}
                            {users.data.map((user) => (
                                <tr key={user.id} className="border-border/60 border-b align-top last:border-0">
                                    <td className="px-4 py-3">
                                        <p className="font-medium">{user.name ?? 'No name'}</p>
                                        <p className="text-muted-foreground text-xs">{[user.email, user.phone_number].filter(Boolean).join(' · ')}</p>
                                    </td>
                                    <td className="px-4 py-3">
                                        <StatusBadge status={user.role} />
                                    </td>
                                    <td className="px-4 py-3 tabular-nums">{user.products_count}</td>
                                    <td className="px-4 py-3">
                                        {user.deleted_at ? (
                                            <span className="text-destructive font-medium">Deleted</span>
                                        ) : user.is_suspended ? (
                                            <span>
                                                <StatusBadge status="suspended" />
                                                {user.suspension_reason && <span className="text-muted-foreground block text-xs">{user.suspension_reason}</span>}
                                            </span>
                                        ) : (
                                            <span className="text-muted-foreground">Active{user.warning_count > 0 ? ` · ${user.warning_count} warning(s)` : ''}</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex flex-wrap items-center gap-2">
                                            {!user.deleted_at && (
                                                <label className="flex items-center gap-2 text-xs font-medium">
                                                    Role
                                                    <select
                                                        value={user.role}
                                                        onChange={(e) =>
                                                            router.put(`/users/${user.id}`, { role: e.target.value }, { preserveScroll: true })
                                                        }
                                                        className="bg-background h-9 rounded-full border px-3 text-sm"
                                                        aria-label={`Role for ${user.name ?? user.email}`}
                                                    >
                                                        <option value="user">User</option>
                                                        <option value="moderator">Moderator</option>
                                                        <option value="admin">Admin</option>
                                                    </select>
                                                </label>
                                            )}
                                            {!user.deleted_at && (
                                                <button
                                                    type="button"
                                                    onClick={async () => {
                                                        if (
                                                            await confirm({
                                                                title: 'Delete this user?',
                                                                message: 'The account can be restored later.',
                                                                confirmLabel: 'Delete',
                                                                destructive: true,
                                                                icon: Trash2,
                                                            })
                                                        ) {
                                                            router.delete(`/users/${user.id}`, { preserveScroll: true });
                                                        }
                                                    }}
                                                    className="border-destructive/40 text-destructive hover:bg-destructive/10 inline-flex min-h-9 items-center rounded-full border px-3 py-1.5 text-xs font-medium"
                                                >
                                                    Delete
                                                </button>
                                            )}
                                            {user.deleted_at && (
                                                <button
                                                    type="button"
                                                    onClick={() => router.post(`/users/${user.id}/restore`, {}, { preserveScroll: true })}
                                                    className="hover:bg-accent inline-flex min-h-9 items-center rounded-full border px-3 py-1.5 text-xs font-medium"
                                                >
                                                    Restore
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    if (
                                                        await confirm({
                                                            title: 'Permanently delete this user?',
                                                            message: 'This cannot be undone.',
                                                            confirmLabel: 'Delete forever',
                                                            destructive: true,
                                                            icon: Trash2,
                                                        })
                                                    ) {
                                                        router.delete(`/users/${user.id}/force`, { preserveScroll: true });
                                                    }
                                                }}
                                                className="border-destructive/40 text-destructive hover:bg-destructive/10 inline-flex min-h-9 items-center rounded-full border px-3 py-1.5 text-xs font-medium"
                                            >
                                                Delete forever
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="text-muted-foreground flex items-center justify-between text-sm">
                    <span>
                        Showing {users.from ?? 0} to {users.to ?? 0} of {users.total} users
                    </span>
                    <span className="flex gap-1">
                        {users.links.map((link, index) => (
                            <Link
                                key={index}
                                href={link.url || '#'}
                                preserveState
                                className={`rounded-full px-3 py-1.5 ${link.active ? 'bg-brand font-semibold text-white' : 'hover:bg-accent'} ${!link.url ? 'pointer-events-none opacity-50' : ''}`}
                                dangerouslySetInnerHTML={{ __html: link.label }}
                            />
                        ))}
                    </span>
                </div>

                <section className="border-border bg-card rounded-2xl border p-4 md:p-6">
                    <h2 className="text-lg font-semibold tracking-tight">Create account</h2>
                    <p className="text-muted-foreground mt-1 text-sm">For new moderators and admins. Share the password with them directly.</p>
                    <form onSubmit={createUser} className="mt-4 grid gap-4 sm:grid-cols-2">
                        <label className="flex flex-col gap-1.5">
                            <span className={labelClass}>Name</span>
                            <input value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} required className={inputClass} />
                            {form.errors.name && <span className="text-destructive text-xs">{form.errors.name}</span>}
                        </label>
                        <label className="flex flex-col gap-1.5">
                            <span className={labelClass}>Email</span>
                            <input type="email" value={form.data.email} onChange={(e) => form.setData('email', e.target.value)} required className={inputClass} />
                            {form.errors.email && <span className="text-destructive text-xs">{form.errors.email}</span>}
                        </label>
                        <label className="flex flex-col gap-1.5">
                            <span className={labelClass}>Phone (optional)</span>
                            <input value={form.data.phone_number} onChange={(e) => form.setData('phone_number', e.target.value)} placeholder="0912 345 678" className={inputClass} />
                            {form.errors.phone_number && <span className="text-destructive text-xs">{form.errors.phone_number}</span>}
                        </label>
                        <label className="flex flex-col gap-1.5">
                            <span className={labelClass}>Password</span>
                            <input type="password" value={form.data.password} onChange={(e) => form.setData('password', e.target.value)} required className={inputClass} />
                            {form.errors.password && <span className="text-destructive text-xs">{form.errors.password}</span>}
                        </label>
                        <label className="flex flex-col gap-1.5">
                            <span className={labelClass}>Role</span>
                            <select value={form.data.role} onChange={(e) => form.setData('role', e.target.value)} className={inputClass}>
                                <option value="user">User</option>
                                <option value="moderator">Moderator</option>
                                <option value="admin">Admin</option>
                            </select>
                        </label>
                        <div className="flex items-end">
                            <button
                                type="submit"
                                disabled={form.processing}
                                className="bg-brand hover:bg-brand-hover inline-flex min-h-11 items-center rounded-full px-6 text-sm font-semibold text-white transition disabled:opacity-60"
                            >
                                Create account
                            </button>
                        </div>
                    </form>
                </section>
            </div>
        </MasterAppLayout>
    );
}

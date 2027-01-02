import { useConfirmDialog } from '@/components/confirm-dialog';
import { StaffPageHeader, inputClass, labelClass } from '@/components/staff-ui';
import MasterAppLayout from '@/layouts/master-app-layout';
import { Head, router } from '@inertiajs/react';
import { FolderTree, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

interface SubcategoryRow {
    id: number;
    category_id: number;
    name: string;
    slug: string | null;
    is_active: boolean;
    position: number;
    products_count: number;
}

interface CategoryRow {
    id: number;
    name: string;
    slug: string | null;
    is_active: boolean;
    position: number;
    products_count: number;
    // Issue #97: false for the six categories without
    // subcategories; add-subcategory is hidden for those.
    has_subcategories?: boolean;
    subcategories: SubcategoryRow[];
}

function NameForm({ url, method, initial, label }: { url: string; method: 'post' | 'patch'; initial: string; label: string }) {
    const [name, setName] = useState(initial);
    return (
        <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
                e.preventDefault();
                router[method](url, { name }, { preserveScroll: true });
            }}
        >
            <input value={name} onChange={(e) => setName(e.target.value)} required aria-label={label} className="bg-background focus:ring-ring h-10 min-w-44 flex-1 rounded-xl border px-3 text-sm focus:ring-2 focus:outline-none" />
            <button type="submit" className="hover:bg-accent inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-medium">
                {method === 'post' ? 'Add' : 'Save'}
            </button>
        </form>
    );
}

/** Admin category and subcategory management. */
export default function Categories({ categories }: { categories: CategoryRow[] }) {
    const { confirm } = useConfirmDialog();
    return (
        <MasterAppLayout>
            <Head title="Categories" />
            <div className="w-full space-y-6 p-4 md:p-8">
                <StaffPageHeader
                    icon={FolderTree}
                    title="Categories"
                    subtitle="Rename, add or delete categories and subcategories. A category with listings cannot be deleted."
                />

                <section className="border-border bg-card rounded-2xl border p-4 md:p-6">
                    <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold tracking-tight">
                        <Plus className="text-brand-text h-5 w-5" /> New category
                    </h2>
                    <NameForm url="/admin/categories" method="post" initial="" label="New category name" />
                </section>

                <div className="space-y-4">
                    {categories.map((category) => (
                        <section key={category.id} className="border-border bg-card rounded-2xl border p-4 md:p-6">
                            <div className="flex flex-wrap items-start gap-3">
                                <div className="min-w-64 flex-1">
                                    <span className={labelClass}>Category · {category.products_count} listings</span>
                                    <div className="mt-1.5">
                                        <NameForm url={`/admin/categories/${category.id}`} method="patch" initial={category.name} label={`Category ${category.name}`} />
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={async () => {
                                        if (
                                            await confirm({
                                                title: `Delete category ${category.name}?`,
                                                message: 'Its subcategories will be deleted too. A category with listings cannot be deleted.',
                                                confirmLabel: 'Delete',
                                                destructive: true,
                                                icon: Trash2,
                                            })
                                        ) {
                                            router.delete(`/admin/categories/${category.id}`, { preserveScroll: true });
                                        }
                                    }}
                                    className="border-destructive/40 text-destructive hover:bg-destructive/10 inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-medium"
                                >
                                    <Trash2 className="h-4 w-4" /> Delete
                                </button>
                            </div>

                            <div className="border-border mt-4 space-y-2 border-t pt-4">
                                {category.subcategories.map((sub) => (
                                    <div key={sub.id} className="flex flex-wrap items-center gap-3">
                                        <div className="min-w-64 flex-1">
                                            <NameForm url={`/admin/subcategories/${sub.id}`} method="patch" initial={sub.name} label={`Subcategory ${sub.name}`} />
                                        </div>
                                        <span className="text-muted-foreground text-xs tabular-nums">{sub.products_count} listings</span>
                                        <button
                                            type="button"
                                            aria-label={`Delete subcategory ${sub.name}`}
                                            onClick={async () => {
                                                if (
                                                    await confirm({
                                                        title: `Delete subcategory ${sub.name}?`,
                                                        confirmLabel: 'Delete',
                                                        destructive: true,
                                                        icon: Trash2,
                                                    })
                                                ) {
                                                    router.delete(`/admin/subcategories/${sub.id}`, { preserveScroll: true });
                                                }
                                            }}
                                            className="border-destructive/40 text-destructive hover:bg-destructive/10 inline-flex h-10 w-10 items-center justify-center rounded-full border"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                ))}
                                {category.has_subcategories === false ? (
                                    <p className="text-muted-foreground pt-2 text-sm">
                                        No subcategories for this category. Listings post with category only.
                                    </p>
                                ) : (
                                    <div className="pt-2">
                                        <span className={labelClass}>New subcategory in {category.name}</span>
                                        <div className="mt-1.5">
                                            <NameForm url={`/admin/categories/${category.id}/subcategories`} method="post" initial="" label={`New subcategory in ${category.name}`} />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </section>
                    ))}
                </div>
            </div>
        </MasterAppLayout>
    );
}

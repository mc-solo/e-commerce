import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { router } from '@inertiajs/react';
import { SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';

export interface FilterState {
    q: string;
    category_id: number | null;
    subcategory_id: number | null;
    location: string | null;
    min_price: number | null;
    max_price: number | null;
    condition: string | null;
    sort: string;
}

export interface Facets {
    locations: string[];
    categories: Array<{
        id: number;
        name: string;
        slug: string | null;
        products_count: number;
        subcategories: Array<{ id: number; name: string }>;
    }>;
    conditions: string[];
    sorts: string[];
}

export const EMPTY_FILTERS: FilterState = {
    q: '',
    category_id: null,
    subcategory_id: null,
    location: null,
    min_price: null,
    max_price: null,
    condition: null,
    sort: 'newest',
};

export function filterQuery(f: FilterState): Record<string, string | number> {
    const out: Record<string, string | number> = {};
    if (f.q) out.q = f.q;
    if (f.category_id) out.category_id = f.category_id;
    if (f.subcategory_id) out.subcategory_id = f.subcategory_id;
    if (f.location) out.location = f.location;
    if (f.min_price !== null) out.min_price = f.min_price;
    if (f.max_price !== null) out.max_price = f.max_price;
    if (f.condition) out.condition = f.condition;
    if (f.sort && f.sort !== 'newest') out.sort = f.sort;
    return out;
}

export function activeFilterCount(f: FilterState): number {
    let n = 0;
    if (f.category_id) n++;
    if (f.subcategory_id) n++;
    if (f.location) n++;
    if (f.min_price !== null || f.max_price !== null) n++;
    if (f.condition) n++;
    if (f.sort && f.sort !== 'newest') n++;
    return n;
}

export function applyFilters(f: FilterState) {
    router.get(
        '/home',
        { ...filterQuery(f), page: 1 },
        { preserveState: true, preserveScroll: false, only: ['products', 'pagination', 'search', 'filters'] },
    );
}

const PRICE_RANGES: Array<{ label: string; min: number | null; max: number | null }> = [
    { label: 'Under 1,000', min: null, max: 1000 },
    { label: '1,000 to 10,000', min: 1000, max: 10000 },
    { label: '10,000 to 50,000', min: 10000, max: 50000 },
    { label: '50,000+', min: 50000, max: null },
];

const SORT_LABELS: Record<string, string> = {
    newest: 'Newest',
    price_asc: 'Price: low to high',
    price_desc: 'Price: high to low',
};

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={active}
            className={`min-h-10 rounded-full border px-4 text-sm font-medium transition ${
                active
                    ? 'border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                    : 'border-border hover:border-foreground/60 bg-transparent'
            }`}
        >
            {children}
        </button>
    );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <section className="border-border/60 border-b py-5 last:border-b-0">
            <h3 className="mb-3 text-base font-semibold">{title}</h3>
            {children}
        </section>
    );
}

export function ProductFilters({ filters, facets }: { filters: FilterState; facets: Facets }) {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState<FilterState>(filters);
    const count = activeFilterCount(filters);

    useEffect(() => {
        if (open) setDraft(filters);
    }, [open, filters]);

    const set = (patch: Partial<FilterState>) => setDraft((d) => ({ ...d, ...patch }));
    const selectedCategory = facets.categories.find((c) => c.id === draft.category_id);

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className="border-border hover:border-foreground/60 relative inline-flex min-h-11 items-center gap-2 rounded-full border px-5 text-sm font-medium transition"
            >
                <SlidersHorizontal className="h-4 w-4" strokeWidth={1.75} />
                Filters
                {count > 0 && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-black px-1 text-xs font-semibold text-white dark:bg-white dark:text-black">
                        {count}
                    </span>
                )}
            </button>

            <Sheet open={open} onOpenChange={setOpen}>
                <SheetContent
                    side="bottom"
                    className="h-[94dvh] gap-0 rounded-t-3xl bg-white p-0 text-neutral-950 dark:bg-neutral-950 dark:text-white sm:inset-x-auto sm:top-0 sm:right-0 sm:bottom-0 sm:h-full sm:w-[430px] sm:rounded-none sm:border-l"
                >
                    <div className="border-border/60 flex items-center justify-between border-b px-6 py-4">
                        <SheetTitle className="text-lg font-semibold">Filters</SheetTitle>
                    </div>

                    <div className="flex-1 overflow-y-auto px-6">
                        <Section title="Category">
                            <div className="flex flex-wrap gap-2">
                                <Chip
                                    active={!draft.category_id}
                                    onClick={() => set({ category_id: null, subcategory_id: null })}
                                >
                                    All
                                </Chip>
                                {facets.categories.map((c) => (
                                    <Chip
                                        key={c.id}
                                        active={draft.category_id === c.id && !draft.subcategory_id}
                                        onClick={() => set({ category_id: c.id, subcategory_id: null })}
                                    >
                                        {c.name}
                                    </Chip>
                                ))}
                            </div>
                            {selectedCategory && selectedCategory.subcategories.length > 0 && (
                                <div className="mt-3 flex flex-wrap gap-2">
                                    {selectedCategory.subcategories.map((s) => (
                                        <Chip
                                            key={s.id}
                                            active={draft.subcategory_id === s.id}
                                            onClick={() =>
                                                set({
                                                    category_id: selectedCategory.id,
                                                    subcategory_id: draft.subcategory_id === s.id ? null : s.id,
                                                })
                                            }
                                        >
                                            {s.name}
                                        </Chip>
                                    ))}
                                </div>
                            )}
                            <p className="text-muted-foreground mt-2 text-xs">
                                A category shows everything under it. Pick a subcategory only to narrow down.
                            </p>
                        </Section>

                        <Section title="Location">
                            <select
                                value={draft.location ?? ''}
                                onChange={(e) => set({ location: e.target.value || null })}
                                className="border-border bg-background min-h-11 w-full rounded-xl border px-3 text-sm"
                                aria-label="Location"
                            >
                                <option value="">All locations</option>
                                {facets.locations.map((city) => (
                                    <option key={city} value={city}>
                                        {city}
                                    </option>
                                ))}
                            </select>
                        </Section>

                        <Section title="Price (ETB)">
                            <div className="flex flex-wrap gap-2">
                                {PRICE_RANGES.map((r) => (
                                    <Chip
                                        key={r.label}
                                        active={draft.min_price === r.min && draft.max_price === r.max}
                                        onClick={() =>
                                            draft.min_price === r.min && draft.max_price === r.max
                                                ? set({ min_price: null, max_price: null })
                                                : set({ min_price: r.min, max_price: r.max })
                                        }
                                    >
                                        {r.label}
                                    </Chip>
                                ))}
                            </div>
                            <div className="mt-3 flex items-center gap-2">
                                <input
                                    type="number"
                                    inputMode="numeric"
                                    min={0}
                                    placeholder="Min"
                                    value={draft.min_price ?? ''}
                                    onChange={(e) => set({ min_price: e.target.value === '' ? null : Number(e.target.value) })}
                                    className="border-border bg-background min-h-11 w-full rounded-xl border px-3 text-sm"
                                    aria-label="Minimum price in ETB"
                                />
                                <span className="text-muted-foreground">to</span>
                                <input
                                    type="number"
                                    inputMode="numeric"
                                    min={0}
                                    placeholder="Max"
                                    value={draft.max_price ?? ''}
                                    onChange={(e) => set({ max_price: e.target.value === '' ? null : Number(e.target.value) })}
                                    className="border-border bg-background min-h-11 w-full rounded-xl border px-3 text-sm"
                                    aria-label="Maximum price in ETB"
                                />
                            </div>
                        </Section>

                        <Section title="Condition">
                            <div className="flex flex-wrap gap-2">
                                <Chip active={!draft.condition} onClick={() => set({ condition: null })}>
                                    Any
                                </Chip>
                                {facets.conditions.map((c) => (
                                    <Chip key={c} active={draft.condition === c} onClick={() => set({ condition: c })}>
                                        {c.charAt(0).toUpperCase() + c.slice(1)}
                                    </Chip>
                                ))}
                            </div>
                        </Section>

                        <Section title="Sort by">
                            <div className="flex flex-col gap-2">
                                {facets.sorts.map((s) => (
                                    <button
                                        key={s}
                                        type="button"
                                        onClick={() => set({ sort: s })}
                                        aria-pressed={draft.sort === s}
                                        className={`flex min-h-11 items-center justify-between rounded-xl border px-4 text-sm font-medium transition ${
                                            draft.sort === s ? 'border-black dark:border-white' : 'border-border'
                                        }`}
                                    >
                                        {SORT_LABELS[s] ?? s}
                                        {draft.sort === s && <span className="h-2 w-2 rounded-full bg-black dark:bg-white" />}
                                    </button>
                                ))}
                            </div>
                        </Section>
                    </div>

                    <div className="border-border/60 flex items-center justify-between gap-3 border-t px-6 py-4">
                        <button
                            type="button"
                            onClick={() => setDraft({ ...EMPTY_FILTERS, q: draft.q })}
                            className="min-h-11 px-2 text-sm font-medium underline underline-offset-4"
                        >
                            Clear all
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setOpen(false);
                                applyFilters(draft);
                            }}
                            className="min-h-12 flex-1 rounded-full bg-black px-6 text-sm font-semibold text-white transition hover:opacity-90 sm:flex-none sm:px-10 dark:bg-white dark:text-black"
                        >
                            Show results
                        </button>
                    </div>
                </SheetContent>
            </Sheet>
        </>
    );
}

export function ActiveFilterChips({ filters, facets }: { filters: FilterState; facets: Facets }) {
    const category = facets.categories.find((c) => c.id === filters.category_id);
    const subcategory = category?.subcategories.find((s) => s.id === filters.subcategory_id);
    const chips: Array<{ key: string; label: string; clear: Partial<FilterState> }> = [];

    if (category && !subcategory) chips.push({ key: 'cat', label: category.name, clear: { category_id: null, subcategory_id: null } });
    if (subcategory) chips.push({ key: 'sub', label: subcategory.name, clear: { subcategory_id: null } });
    if (filters.location) chips.push({ key: 'loc', label: filters.location, clear: { location: null } });
    if (filters.min_price !== null || filters.max_price !== null) {
        const label =
            filters.min_price !== null && filters.max_price !== null
                ? `ETB ${filters.min_price.toLocaleString()} to ${filters.max_price.toLocaleString()}`
                : filters.min_price !== null
                  ? `ETB ${filters.min_price.toLocaleString()}+`
                  : `Under ETB ${filters.max_price?.toLocaleString()}`;
        chips.push({ key: 'price', label, clear: { min_price: null, max_price: null } });
    }
    if (filters.condition)
        chips.push({
            key: 'cond',
            label: filters.condition.charAt(0).toUpperCase() + filters.condition.slice(1),
            clear: { condition: null },
        });
    if (filters.sort && filters.sort !== 'newest')
        chips.push({ key: 'sort', label: SORT_LABELS[filters.sort] ?? filters.sort, clear: { sort: 'newest' } });

    if (chips.length === 0) return null;

    return (
        <div className="flex flex-wrap items-center gap-2">
            {chips.map((chip) => (
                <span
                    key={chip.key}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-black py-1 pr-2 pl-3.5 text-sm font-medium text-white dark:bg-white dark:text-black"
                >
                    {chip.label}
                    <button
                        type="button"
                        aria-label={`Remove ${chip.label} filter`}
                        onClick={() => applyFilters({ ...filters, ...chip.clear })}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-white/20 dark:hover:bg-black/10"
                    >
                        <X className="h-3.5 w-3.5" />
                    </button>
                </span>
            ))}
            <button
                type="button"
                onClick={() => applyFilters({ ...EMPTY_FILTERS, q: filters.q })}
                className="min-h-9 px-2 text-sm font-medium underline underline-offset-4"
            >
                Clear all
            </button>
        </div>
    );
}

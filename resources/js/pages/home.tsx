import { AppSidebarHeader } from '@/components/app-sidebar-header';
import AppLayout from '@/layouts/app-layout';
import { Product } from '@/types';
import { Head, router } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { ActiveFilterChips, EMPTY_FILTERS, ProductFilters, applyFilters, filterQuery, type Facets, type FilterState } from '@/components/product-filters';
import { useCallback, useEffect, useRef, useState } from 'react';

interface HomePageProps {
    products: Product[];
    pagination: {
        current_page: number;
        last_page: number;
        total?: number;
    };
    search: string;
    filters?: FilterState;
    facets?: Facets;
}

function SkeletonCard() {
    return (
        <div aria-hidden="true" className="animate-pulse">
            <div className="border-border/50 aspect-square w-full rounded-2xl border bg-neutral-200 dark:bg-neutral-800" />
            <div className="mt-3 space-y-2 px-1 pb-2">
                <div className="mx-auto h-4 w-3/4 rounded bg-gray-200 dark:bg-gray-800" />
                <div className="mx-auto h-3 w-1/2 rounded bg-gray-200 dark:bg-gray-800" />
                <div className="mx-auto h-3 w-1/3 rounded bg-gray-200 dark:bg-gray-800" />
            </div>
        </div>
    );
}

export default function Homepage({ products, pagination, search, filters = EMPTY_FILTERS, facets }: HomePageProps) {
    const filterKey = JSON.stringify(filters);
    const [items, setItems] = useState<Product[]>(products);
    const [page, setPage] = useState(pagination.current_page);
    const [loading, setLoading] = useState(false);
    const lastPage = pagination.last_page;
    const hasMore = page < lastPage;
    const searchRef = useRef('');

    // Reset the grid when a new search or filter set arrives as page 1.
    useEffect(() => {
        if (searchRef.current !== filterKey || pagination.current_page === 1) {
            searchRef.current = filterKey;
            setItems(products);
            setPage(pagination.current_page);
        }
    }, [filterKey, products, pagination.current_page]);

    // Prefetch the next page while the user browses, so Load more
    // feels instant even on slow connections.
    useEffect(() => {
        if (!hasMore) return;
        const timer = setTimeout(() => {
            router.prefetch(
                '/home',
                {
                    method: 'get',
                    data: { ...filterQuery(filters), page: page + 1 },
                    only: ['products', 'pagination', 'search', 'filters'],
                },
                { cacheFor: '30s' },
            );
        }, 800);
        return () => clearTimeout(timer);
    }, [page, hasMore, filterKey]); // eslint-disable-line react-hooks/exhaustive-deps

    const loadMore = useCallback(() => {
        if (loading || !hasMore) return;
        setLoading(true);

        router.get(
            '/home',
            { ...filterQuery(filters), page: page + 1 },
            {
                preserveState: true,
                preserveScroll: true,
                only: ['products', 'pagination', 'search', 'filters'],
                onSuccess: (visit: any) => {
                    const newProducts: Product[] = visit.props.products;
                    setItems((prev) => {
                        const seen = new Set(prev.map((p) => p.id));
                        return [...prev, ...newProducts.filter((p) => !seen.has(p.id))];
                    });
                    setPage(visit.props.pagination.current_page);
                },
                onFinish: () => setLoading(false),
            },
        );
    }, [loading, hasMore, page, filterKey]); // eslint-disable-line react-hooks/exhaustive-deps

    return (
        <AppLayout>
            <AppSidebarHeader />
            <Head title="Home" />

            <div className="flex h-full flex-1 flex-col p-4 sm:p-6">
                <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
                    <div>
                        <p className="text-brand-text text-[11px] font-semibold tracking-[0.18em] uppercase">ET COM · እጅ በእጅ</p>
                        <h1 className="mt-1 text-3xl leading-[1.02] font-semibold tracking-[-0.03em] sm:text-4xl">Buy and sell. Hand to hand.</h1>
                    </div>
                    <p className="text-muted-foreground max-w-xs text-[15px] leading-relaxed">Simple listings from people near you, all over Ethiopia.</p>
                </div>
                {/* Filter bar on top, AfroTie/Airbnb style */}
                <div className="mb-4 flex flex-wrap items-center gap-3">
                    {facets && <ProductFilters filters={filters} facets={facets} />}
                    {facets && <ActiveFilterChips filters={filters} facets={facets} />}
                    <span className="text-muted-foreground ml-auto text-[11px] font-semibold tracking-[0.14em] uppercase tabular-nums">
                        {pagination.total !== undefined ? `${pagination.total.toLocaleString()} listings` : ''}
                    </span>
                </div>

                {items.length === 0 && !loading && (
                    <div className="py-16 text-center">
                        <p className="text-xl font-semibold tracking-tight">No listings match these filters</p>
                        <p className="text-muted-foreground mt-1 text-sm">Try a wider price range or another location.</p>
                        <button
                            type="button"
                            onClick={() => applyFilters({ ...EMPTY_FILTERS })}
                            className="bg-brand hover:bg-brand-hover mt-5 min-h-11 rounded-full px-6 text-sm font-semibold text-black transition"
                        >
                            Clear filters
                        </button>
                    </div>
                )}

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
                    {items.map((product) => (
                        <a
                            key={product.id}
                            href={product.url || `/products/${product.slug || product.id}`}
                            className="group relative overflow-hidden rounded-2xl transition-colors duration-200"
                        >
                            <div className="border-border aspect-square w-full overflow-hidden rounded-2xl border bg-white dark:bg-neutral-900">
                                <img
                                    loading="lazy"
                                    src={product.images[0]?.thumb_url || product.images[0]?.url || '/headPhones.jpg'}
                                    alt={product.title}
                                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                                />
                            </div>
                            <div className="mt-3 px-1 pb-2">
                                {(product.brand || product.location) && (
                                    <p className="text-muted-foreground line-clamp-1 text-[11px] font-semibold tracking-[0.14em] uppercase">
                                        {[product.brand, product.location].filter(Boolean).join(' · ')}
                                    </p>
                                )}
                                <p className="mt-1 line-clamp-2 text-[17px] leading-snug font-semibold tracking-tight">{product.title}</p>
                                <p className="text-brand-text mt-1.5 text-[15px] font-semibold tabular-nums">ETB {Number(product.price).toLocaleString('en-US')}</p>
                            </div>
                        </a>
                    ))}

                    {loading &&
                        Array.from({ length: 12 }).map((_, i) => <SkeletonCard key={`skeleton-${i}`} />)}
                </div>

                {hasMore && (
                    <div className="flex justify-center py-8">
                        <button
                            type="button"
                            onClick={loadMore}
                            disabled={loading}
                            className="bg-primary text-primary-foreground hover:bg-brand-hover inline-flex min-h-12 items-center gap-2 rounded-full px-8 text-base font-semibold transition disabled:opacity-60"
                        >
                            {loading && <LoaderCircle className="h-5 w-5 animate-spin" />}
                            {loading ? 'Loading…' : 'Load more'}
                        </button>
                    </div>
                )}

                {!hasMore && items.length > 0 && (
                    <p className="py-8 text-center text-sm text-gray-500">You have seen everything{search ? ` for “${search}”` : ''}.</p>
                )}
            </div>
        </AppLayout>
    );
}

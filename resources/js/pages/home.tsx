import { AppSidebarHeader } from '@/components/app-sidebar-header';
import AppLayout from '@/layouts/app-layout';
import { Product } from '@/types';
import { Head, router } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

interface HomePageProps {
    products: Product[];
    pagination: {
        current_page: number;
        last_page: number;
        total?: number;
    };
    search: string;
}

function SkeletonCard() {
    return (
        <div aria-hidden="true" className="animate-pulse">
            <div className="border-border/50 aspect-square w-full rounded-xl border bg-gray-200 dark:bg-gray-800" />
            <div className="mt-3 space-y-2 px-1 pb-2">
                <div className="mx-auto h-4 w-3/4 rounded bg-gray-200 dark:bg-gray-800" />
                <div className="mx-auto h-3 w-1/2 rounded bg-gray-200 dark:bg-gray-800" />
                <div className="mx-auto h-3 w-1/3 rounded bg-gray-200 dark:bg-gray-800" />
            </div>
        </div>
    );
}

export default function Homepage({ products, pagination, search }: HomePageProps) {
    const [items, setItems] = useState<Product[]>(products);
    const [page, setPage] = useState(pagination.current_page);
    const [loading, setLoading] = useState(false);
    const lastPage = pagination.last_page;
    const hasMore = page < lastPage;
    const searchRef = useRef(search);

    // Reset the grid when a new search arrives as page 1.
    useEffect(() => {
        if (searchRef.current !== search || pagination.current_page === 1) {
            searchRef.current = search;
            setItems(products);
            setPage(pagination.current_page);
        }
    }, [search, products, pagination.current_page]);

    // Prefetch the next page while the user browses, so Load more
    // feels instant even on slow connections.
    useEffect(() => {
        if (!hasMore) return;
        const timer = setTimeout(() => {
            router.prefetch(
                '/home',
                {
                    method: 'get',
                    data: { q: search, page: page + 1 },
                    only: ['products', 'pagination', 'search'],
                },
                { cacheFor: '30s' },
            );
        }, 800);
        return () => clearTimeout(timer);
    }, [page, hasMore, search]);

    const loadMore = useCallback(() => {
        if (loading || !hasMore) return;
        setLoading(true);

        router.get(
            '/home',
            { q: search, page: page + 1 },
            {
                preserveState: true,
                preserveScroll: true,
                only: ['products', 'pagination', 'search'],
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
    }, [loading, hasMore, page, search]);

    return (
        <AppLayout>
            <AppSidebarHeader />
            <Head title="Home" />

            <div className="flex h-full flex-1 flex-col p-6">
                {items.length === 0 && !loading && (
                    <p className="py-10 text-center text-gray-500">
                        No items found matching “<strong>{search}</strong>”
                    </p>
                )}

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
                    {items.map((product) => (
                        <a
                            key={product.id}
                            href={product.url || `/products/${product.slug || product.id}`}
                            className="group relative overflow-hidden rounded-xl transition-all duration-200 hover:shadow-lg"
                        >
                            <div className="border-border/50 dark:border-border/80 aspect-square w-full overflow-hidden rounded-xl border bg-white dark:bg-gray-800">
                                <img
                                    loading="lazy"
                                    src={product.images[0]?.thumb_url || product.images[0]?.url || '/headPhones.jpg'}
                                    alt={product.title}
                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                />
                            </div>
                            <div className="mt-3 px-1 pb-2 text-center">
                                <p className="text-foreground/80 line-clamp-2 text-lg">{product.title}</p>
                                <h3 className="text-foreground group-hover:text-primary line-clamp-1 text-sm font-medium">{product.brand}</h3>
                                <p className="text-primary mt-1 text-sm font-bold">ETB {product.price}</p>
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
                            className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex min-h-12 items-center gap-2 rounded-full px-8 text-base font-medium transition disabled:opacity-60"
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

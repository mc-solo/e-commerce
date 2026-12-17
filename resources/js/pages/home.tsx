import { AppSidebarHeader } from '@/components/app-sidebar-header';
import AppLayout from '@/layouts/app-layout';
import { Product } from '@/types';
import { Head, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import InfiniteScroll from 'react-infinite-scroll-component';

interface HomePageProps {
    products: Product[]; // initial items
    pagination: {
        // this comes from the home ctlr
        current_page: number;
        last_page: number;
    };
    search: string;
}

export default function Homepage({ products, pagination, search }: HomePageProps) {
    const [items, setItems] = useState<Product[]>(products);
    const [page, setPage] = useState(pagination.current_page);
    const lastPage = pagination.last_page;

    // reset items and page when search term changes
    useEffect(()=>{
        setItems(products);
        setPage(pagination.current_page);
    }, [search, products, pagination.current_page]);


    const loadMore = () => {
        if (page >= lastPage) return;

        const nextPage = page + 1;

        router.get(
            '/home',
            { q: search, page: nextPage },
            {
                preserveState: true,
                preserveScroll: true,
                only: ['products', 'pagination', 'search'],
                onSuccess: (page: any) => {
                    const newProducts: Product[] = page.props.products;
                    const newPage: number = page.props.pagination.current_page;
                    setItems((prev) => [...prev, ...newProducts]);
                    setPage(newPage);
                },
            },
        );
    };

    return (
        <AppLayout>
            <AppSidebarHeader />
            <Head title="Home" />

            <div className="flex h-full flex-1 flex-col p-6">
                {items.length === 0 && (
                    <p className="py-10 text-center text-gray-500">
                        No items found matching “<strong>{search}</strong>”
                    </p>
                )}

                <InfiniteScroll
                    dataLength={items.length}
                    next={loadMore}
                    hasMore={page < lastPage}
                    loader={<p className="py-4 text-center">Loading more items…</p>}
                >
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
                        {items.map((product) => (
                            <a
                                key={product.id}
                                href={`/products/${product.id}`}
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
                    </div>
                </InfiniteScroll>
            </div>
        </AppLayout>
    );
}
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/react';
import { ChevronDown, Eye, Heart, Pen, Trash2, Zap } from 'lucide-react';
import { useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Dashboard',
        href: '/dashboard',
    },
];

interface ProductImage {
    id: number;
    image_path: string;
    product_id: number;
    created_at: string;
    updated_at: string;
}

interface Product {
    id: number;
    slug?: string | null;
    url?: string | null;
    title: string;
    description: string;
    price: number;
    user_id: number;
    created_at: string;
    updated_at: string;
    expires_at?: string | null;
    days_remaining?: number | null;
    images: ProductImage[];
}

interface User {
    id: number;
    name: string;
    email: string;
}

interface SalesInsightsProps {
    item_data: {
        items: {
            data: Product[];
            current_page: number;
            last_page: number;
            per_page: number;
            total: number;
        };
        total_items_posted_so_far: number;
    };
    auth: {
        user: User;
    };
}

export default function Dashboard({ item_data, auth }: SalesInsightsProps) {
    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };


    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Sales Insights" />
            <AppSidebarHeader />
            <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-6">
                {/* Metrics Grid */}
                <div className="grid gap-4 sm:gap-6 md:grid-cols-3">
                    {/* Metric Card 1 */}
                    <div className="bg-card border-border/50 dark:border-border/80 dark:bg-card/80 relative overflow-hidden rounded-xl border p-4 backdrop-blur-sm transition-all hover:shadow-lg">
                        <div className="space-y-1">
                            <h3 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">your posts so far</h3>
                            <p className="text-2xl font-bold md:text-3xl">{item_data.total_items_posted_so_far}</p>
                        </div>
                        <div className="bg-primary/10 text-primary absolute top-4 right-4 h-12 w-12 rounded-full p-2"></div>
                    </div>

                    {/* Metric Card 2 */}
                    <div className="bg-card border-border/50 dark:border-border/80 dark:bg-card/80 relative overflow-hidden rounded-xl border p-4 backdrop-blur-sm transition-all hover:shadow-lg">
                        <div className="space-y-1">
                            <h3 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">Revenue</h3>
                            <p className="text-2xl font-bold md:text-3xl">ETB 23,456</p>
                        </div>
                        <div className="absolute top-4 right-4 flex h-12 w-12 items-center justify-center rounded-full bg-brand/10 p-2 text-brand-text"></div>
                    </div>

                    {/* Metric Card 3 */}
                    <div className="bg-card border-border/50 dark:border-border/80 dark:bg-card/80 relative overflow-hidden rounded-xl border p-4 backdrop-blur-sm transition-all hover:shadow-lg">
                        <div className="space-y-1">
                            <h3 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">Rating</h3>
                            <p className="text-2xl font-bold md:text-3xl">5.0</p>
                        </div>
                        <div className="absolute top-4 right-4 h-12 w-12 rounded-full bg-brand/10 p-2 text-brand-text"></div>
                    </div>
                </div>

                {/* Main Content Area */}
                <div className="border-border/50 dark:border-border/80 bg-card flex-1 rounded-xl border shadow-sm transition-all hover:shadow-md">
                    <div className="p-4 md:p-6">
                        <div className="mb-6 flex items-center justify-between">
                            <h2 className="text-lg font-semibold">Active Listings</h2>
                            <button className="text-primary hover:text-primary/80 text-sm font-medium transition-colors">View All</button>
                        </div>

                        {/* Active Ads List - Card Format */}
                        <div className="space-y-3">
                            {item_data.items.data.length === 0 ? (
                                <div className="py-10 text-center">
                                    <p className="text-muted-foreground text-lg">Dear {auth.user.name || 'seller'}, you currently have no active listings.</p>
                                    <p className="text-muted-foreground mt-2">Start by creating your first product listing!</p>
                                </div>
                            ) : (
                                item_data.items.data.map((item) => {
                                    const [isExpanded, setIsExpanded] = useState(false);

                                    return (
                                        <div
                                            key={item.id}
                                            className="border-border/20 dark:border-border/40 hover:bg-muted/40 flex flex-col gap-3 rounded-lg border p-3 transition-colors"
                                        >
                                            <div
                                                className="flex cursor-pointer items-center justify-between"
                                                onClick={() => setIsExpanded(!isExpanded)}
                                            >
                                                <div className="flex-1 space-y-1">
                                                    <h4 className="text-base font-medium sm:text-lg"><a href={item.url || `/products/${item.slug || item.id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">{item.title}</a></h4>
                                                    <p className="text-muted-foreground text-sm">Posted: {formatDate(item.created_at)}</p>
                                                    <p className="text-sm font-medium">
                                                        {item.days_remaining !== null && item.days_remaining !== undefined
                                                            ? item.days_remaining <= 3
                                                                ? <span className="text-brand-text">{item.days_remaining} day{item.days_remaining === 1 ? '' : 's'} left, removed after 30 days</span>
                                                                : <span className="text-muted-foreground">{item.days_remaining} days left</span>
                                                            : null}
                                                    </p>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-muted-foreground text-sm font-medium">ETB {item.price}</span>
                                                    <ChevronDown
                                                        className={`text-muted-foreground h-5 w-5 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}
                                                    />
                                                </div>
                                            </div>

                                            {/* Expandable Content */}
                                            <div
                                                className={`overflow-hidden transition-all duration-300 ease-in-out ${isExpanded ? 'max-h-40 opacity-100' : 'max-h-0 opacity-0'
                                                    }`}
                                            >
                                                <div className="border-border/20 mt-3 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                                                    {/* Stats */}
                                                    <div className="flex flex-wrap items-center gap-4">
                                                        <div className="flex items-center gap-1.5">
                                                            <Eye className="text-muted-foreground h-4 w-4" />
                                                            <span className="text-sm font-medium">12k Views</span>
                                                        </div>
                                                        <div className="flex items-center gap-1.5">
                                                            <Heart className="text-muted-foreground h-4 w-4" />
                                                            <span className="text-sm font-medium">234 Saves</span>
                                                        </div>
                                                    </div>

                                                    {/* Action Buttons */}
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <a href={`/products/${item.slug || item.id}/edit`}>
                                                            <button className="flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-accent focus:ring-2 focus:ring-brand/50 focus:outline-none">
                                                                <Pen className="h-3.5 w-3.5" />
                                                                <span>Update</span>
                                                            </button>
                                                        </a>
                                                        <button
                                                            onClick={() => {
                                                                if (confirm('Delete this listing? Its link will stop working for everyone.')) {
                                                                    router.delete(`/products/${item.slug || item.id}`);
                                                                }
                                                            }}
                                                            className="flex cursor-pointer items-center gap-1.5 rounded-full border border-destructive/40 px-3 py-1.5 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10 focus:ring-2 focus:ring-destructive/40 focus:outline-none"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                            <span>Delete</span>
                                                        </button>
                                                        <button className="flex cursor-pointer items-center gap-1.5 rounded-full bg-brand px-3 py-1.5 text-xs font-semibold text-black transition-colors hover:bg-brand-hover focus:ring-2 focus:ring-brand/50 focus:outline-none">
                                                            <Zap className="h-3.5 w-3.5" />
                                                            <span>Boost</span>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}

import { PlaceholderPattern } from '@/components/ui/placeholder-pattern';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head } from '@inertiajs/react';
import { ChevronDown } from 'lucide-react';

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
    title: string;
    description: string;
    price: number;
    user_id: number;
    created_at: string;
    updated_at: string;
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

export default function Dashboard({item_data, auth}: SalesInsightsProps) {
    // format date to readable format
    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Dashboard" />
            <div className="flex h-full flex-1 flex-col gap-6 p-6">
                {/* Metrics Grid */}
                <div className="grid gap-6 md:grid-cols-3">
                    {/* Metric Card 1 */}
                    <div className="border-border/50 dark:border-border/80 bg-card relative overflow-hidden rounded-xl border p-6 shadow-sm">
                        <div className="space-y-2">
                            <h3 className="text-muted-foreground text-sm font-medium">Total Items Posted So Far</h3>
                            <p className="text-3xl font-bold">{item_data.total_items_posted_so_far}</p>
                        </div>
                    </div>

                    {/* Metric Card 2 */}
                    <div className="border-border/50 dark:border-border/80 bg-card relative overflow-hidden rounded-xl border p-6 shadow-sm">
                        <div className="space-y-2">
                            <h3 className="text-muted-foreground text-sm font-medium">Estimated Revenue</h3>
                            <p className="text-3xl font-bold">ETB 23,456</p>
                        </div>
                    </div>

                    {/* Metric Card 3 */}
                    <div className="border-border/50 dark:border-border/80 bg-card relative overflow-hidden rounded-xl border p-6 shadow-sm">
                        <div className="space-y-2">
                            <h3 className="text-muted-foreground text-sm font-medium">Your Rating</h3>
                            <p className="text-3xl font-bold">5.0</p>
                        </div>
                    </div>
                </div>

                {/* Main Content Area */}
                <div className="border-border/50 dark:border-border/80 bg-card flex-1 rounded-xl border shadow-sm">
                    <div className="p-6">
                        <div className="mb-6 flex items-center justify-between">
                            <h2 className="text-lg font-semibold">Details of Your Active Ads</h2>
                            <button className="text-primary text-sm font-medium hover:underline">
                                View All
                            </button>
                        </div>
                        
                        {/* Active Ads List */}
                        <div className="space-y-4">
                            {item_data.items.data.length === 0 ? (
                                <div className="text-center py-8">
                                    <p className="text-muted-foreground text-lg">
                                        Dear {auth.user.name}, you currently have no active ads.
                                    </p>
                                    <p className="text-muted-foreground mt-2">
                                        Start by creating your first listing!
                                    </p>
                                </div>
                            ) : (
                                item_data.items.data.map((item) => (
                                    <div 
                                        key={item.id}
                                        className="border-border/20 dark:border-border/40 flex flex-col sm:flex-row sm:items-center justify-between rounded-lg border p-4 transition-colors hover:bg-muted/50 gap-3"
                                    >
                                        <div className="space-y-1 flex-1">
                                            <h4 className="font-medium text-base sm:text-lg">{item.title}</h4>
                                            <p className="text-muted-foreground text-sm">
                                                Posted on: {formatDate(item.created_at)}
                                            </p>
                                        </div>
                                        <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-4">
                                            <span className="text-muted-foreground text-sm font-medium">
                                                ETB {item.price}
                                            </span>
                                            <ChevronDown className="h-5 w-5 text-muted-foreground cursor-pointer flex-shrink-0" />
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
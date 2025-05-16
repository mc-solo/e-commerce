import { PlaceholderPattern } from '@/components/ui/placeholder-pattern';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head } from '@inertiajs/react';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Dashboard',
        href: '/dashboard',
    },
];

interface SalesInsightsProps {
    item_data: {
        'items': any[],
        'total_items_posted_so_far': number,
    }
}

export default function Dashboard({item_data}: SalesInsightsProps) {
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
                            {/* we may introduce a filter or a graph here later */}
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
                            <h2 className="text-lg font-semibold">Details of Your Active Ads </h2>
                            <button className="text-primary text-sm font-medium hover:underline">
                                View All
                            </button>
                        </div>
                        
                        {/* Activity List */}
                        <div className="space-y-4">
                            {[1, 2, 3, 4].map((item) => (
                                <div 
                                    key={item}
                                    className="border-border/20 dark:border-border/40 flex items-center justify-between rounded-lg border p-4 transition-colors hover:bg-muted/50"
                                >
                                    <div className="space-y-1">
                                        <h4 className="font-medium">New order #100{item}</h4>
                                        <p className="text-muted-foreground text-sm">
                                            Customer: John Doe • ${item * 250}
                                        </p>
                                    </div>
                                    <div className="text-muted-foreground text-sm">
                                        2{item} minutes ago
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
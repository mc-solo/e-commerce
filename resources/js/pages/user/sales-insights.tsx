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

export default function Dashboard() {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Dashboard" />
            <div className="flex h-full flex-1 flex-col gap-6 p-6">
                {/* Metrics Grid */}
                <div className="grid gap-6 md:grid-cols-3">
                    {/* Metric Card 1 */}
                    <div className="border-border/50 dark:border-border/80 bg-card relative overflow-hidden rounded-xl border p-6 shadow-sm">
                        <div className="space-y-2">
                            <h3 className="text-muted-foreground text-sm font-medium">Total Users</h3>
                            <p className="text-3xl font-bold">2,345</p>
                            <div className="text-muted-foreground text-xs">+12.3% from last month</div>
                        </div>
                    </div>

                    {/* Metric Card 2 */}
                    <div className="border-border/50 dark:border-border/80 bg-card relative overflow-hidden rounded-xl border p-6 shadow-sm">
                        <div className="space-y-2">
                            <h3 className="text-muted-foreground text-sm font-medium">Active Sessions</h3>
                            <p className="text-3xl font-bold">589</p>
                            <div className="text-muted-foreground text-xs">+8.2% from last week</div>
                        </div>
                    </div>

                    {/* Metric Card 3 */}
                    <div className="border-border/50 dark:border-border/80 bg-card relative overflow-hidden rounded-xl border p-6 shadow-sm">
                        <div className="space-y-2">
                            <h3 className="text-muted-foreground text-sm font-medium">Revenue</h3>
                            <p className="text-3xl font-bold">$23,456</p>
                            <div className="text-muted-foreground text-xs">+5.1% from last quarter</div>
                        </div>
                    </div>
                </div>

                {/* Main Content Area */}
                <div className="border-border/50 dark:border-border/80 bg-card flex-1 rounded-xl border shadow-sm">
                    <div className="p-6">
                        <div className="mb-6 flex items-center justify-between">
                            <h2 className="text-lg font-semibold">Recent Activity</h2>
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
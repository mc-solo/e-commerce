import { Search } from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { Head } from '@inertiajs/react';

export default function Homepage() {
    // this is a sample data: to be replaced with dynamic data from server
    const products = Array(12).fill({
        id: 1,
        title: "Premium Wireless Headphones",
        price: 299.99,
        image: "/headPhones.jpg",
        brand: "AudioMaster",
        location: "Addis Ababa, AA"
    });

    return (
        <AppLayout>
            <Head title="Home" />
            <div className="flex h-full flex-1 flex-col p-6">
                {/* Search & Filters Section */}
                <div className="mb-8 space-y-6">
                    {/* Search Bar */}
                    <div className="relative">
                        <Search className="text-muted-foreground absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2" />
                        <input
                            type="text"
                            placeholder="Search products..."
                            className="border-border/50 dark:border-border/80 dark:bg-gray-800 w-full rounded-xl border py-3 pl-12 pr-4 shadow-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>

                    {/* Filters */}
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                        <select className="border-border/50 dark:border-border/80 dark:bg-gray-800 rounded-lg border bg-transparent px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary">
                            <option>Price</option>
                            <option>$0 - $100</option>
                            <option>$100 - $500</option>
                            <option>$500+</option>
                        </select>

                        <select className="border-border/50 dark:border-border/80 dark:bg-gray-800 rounded-lg border bg-transparent px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary">
                            <option>Brand</option>
                            <option>AudioMaster</option>
                            <option>TechPro</option>
                            <option>UrbanWear</option>
                        </select>

                        <select className="border-border/50 dark:border-border/80 dark:bg-gray-800 rounded-lg border bg-transparent px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary">
                            <option>Location</option>
                            <option>New York</option>
                            <option>Los Angeles</option>
                            <option>Chicago</option>
                        </select>

                        <input
                            type="date"
                            className="border-border/50 dark:border-border/80 dark:bg-gray-800 rounded-lg border bg-transparent px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                    </div>
                </div>

                {/* Product Grid */}
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                    {products.map((product, index) => (
                        <a
                            key={index}
                            href={`/products/${product.id}`}
                            className="group relative overflow-hidden rounded-xl transition-all duration-200 hover:shadow-lg dark:hover:shadow-gray-700"
                        >
                            <div className="border-border/50 dark:border-border/80 dark:bg-gray-800 aspect-square w-full overflow-hidden rounded-xl border bg-white">
                                <img
                                    src={product.image}
                                    alt={product.title}
                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                />
                            </div>
                            
                            <div className="mt-3 px-1 pb-2">
                                <h3 className="text-foreground line-clamp-1 text-sm font-medium group-hover:text-primary">
                                    {product.brand}
                                </h3>
                                <p className="text-foreground/80 line-clamp-2 text-sm">
                                    {product.title}
                                </p>
                                <p className="mt-1 text-lg font-bold text-primary">
                                    ${product.price.toFixed(2)}
                                </p>
                            </div>
                        </a>
                    ))}
                </div>
            </div>
        </AppLayout>
    );
}
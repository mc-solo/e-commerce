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

                {/* Product Grid */}
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
                    {products.map((product, index) => (
                        <a
                            key={index}
                            href={`/products/${product.id}`}
                            className="group relative overflow-hidden rounded-xl transition-all duration-200 hover:shadow-lg "
                        >
                            <div className="border-border/50 dark:border-border/80 dark:bg-gray-800 aspect-square w-full overflow-hidden rounded-xl border bg-white">
                                <img
                                    src={product.image}
                                    alt={product.title}
                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                />
                            </div>
                            
                            <div className="mt-3 px-1 pb-2">
                                <p className="text-center text-foreground/80 line-clamp-2 text-sm">
                                    {product.title}
                                </p>
                                <h3 className="text-center text-foreground line-clamp-1 text-sm font-medium group-hover:text-primary">
                                    {product.brand}
                                </h3>
                                <p className="text-center mt-1 text-lg font-bold text-primary">
                                    ETB  {product.price.toFixed(2)}
                                </p>
                            </div>
                        </a>
                    ))}
                </div>
            </div>
        </AppLayout>
    );
}
import React from 'react';
import AppLayout from '@/layouts/app-layout';
import { Head } from '@inertiajs/react';
import SearchBox from '@/components/search-bar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';

import { Product } from '@/types';

interface HomePageProps {
  products: Product[];
  pagination: {
    total: number;
    per_page: number;
    current: number;
    last_page: number;
  };
  search: string;
}

export default function Homepage({ products, pagination, search }: HomePageProps) {
  return (
    <AppLayout>
      <AppSidebarHeader />
      <Head title="Home" />
      <div className="flex h-full flex-1 flex-col p-6">

        {products.length === 0 && (
          <p className="text-center py-10 text-gray-500">
            No items found matching “<strong>{search}</strong>”
          </p>
        )}

        {/* Product Grid */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
          {products.map((product) => (
            <a
              key={product.id}
              href={`/products/${product.id}`}
              className="group relative overflow-hidden rounded-xl transition-all duration-200 hover:shadow-lg"
            >
              <div className="aspect-square w-full overflow-hidden rounded-xl border bg-white dark:bg-gray-800 border-border/50 dark:border-border/80">
                <img
                  src={product.images[0]?.url || '/headPhones.jpg'}
                  alt={product.title}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="mt-3 px-1 pb-2">
                <p className="text-foreground/80 line-clamp-2 text-center text-lg">
                  {product.title}
                </p>
                <h3 className="text-foreground group-hover:text-primary line-clamp-1 text-center text-sm font-medium">
                  {product.brand}
                </h3>
                <p className="text-primary mt-1 text-center text-sm font-bold">
                  ETB {product.price}
                </p>
              </div>
            </a>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
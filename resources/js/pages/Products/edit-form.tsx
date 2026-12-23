import PostFlow from '@/components/post-flow';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import AppLayout from '@/layouts/app-layout';
import { Head } from '@inertiajs/react';

interface EditProduct {
    id: number;
    title: string;
    subcategory_id: number;
    category_id: number | null;
    brand: string | null;
    price: number;
    negotiable: boolean;
    description: string | null;
    condition: string;
    location: string;
    tenure: string | null;
    fuel_type: string | null;
    images: { id: number; url: string | null }[];
}

export default function EditForm({ product, cities, can_post }: { product: EditProduct; cities: string[]; can_post: boolean }) {
    return (
        <AppLayout>
            <Head title="Edit listing" />
            <AppSidebarHeader />
            <PostFlow
                mode="edit"
                cities={cities}
                canPost={can_post}
                productId={product.id}
                existingPhotos={product.images}
                initial={{
                    title: product.title,
                    categoryId: product.category_id ? String(product.category_id) : '',
                    subcategoryId: String(product.subcategory_id),
                    brand: product.brand ?? '',
                    price: String(product.price),
                    negotiable: product.negotiable,
                    description: product.description ?? '',
                    condition: product.condition,
                    location: product.location,
                    tenure: product.tenure ?? '',
                    fuelType: product.fuel_type ?? '',
                }}
            />
        </AppLayout>
    );
}

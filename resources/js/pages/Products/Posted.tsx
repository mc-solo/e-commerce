import { AppSidebarHeader } from '@/components/app-sidebar-header';
import AppLayout from '@/layouts/app-layout';
import { Head, Link } from '@inertiajs/react';
import { Check, Copy, Eye, Plus } from 'lucide-react';
import { useState } from 'react';

interface PostedProduct {
    title: string;
    price: number;
    negotiable: boolean;
    url: string;
    image_url: string | null;
}

export default function Posted({ product }: { product: PostedProduct }) {
    const [copied, setCopied] = useState(false);
    const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}${product.url}` : product.url;

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(shareUrl);
            setCopied(true);
        } catch {
            setCopied(false);
        }
    };

    return (
        <AppLayout>
            <Head title="Listing published" />
            <AppSidebarHeader />
            <div className="mx-auto w-full max-w-xl px-4 py-12 text-center sm:px-6">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand text-black">
                    <Check className="h-8 w-8" />
                </span>
                <h1 className="mt-5 text-3xl font-bold tracking-tight">Your listing is live</h1>
                <p className="text-muted-foreground mt-2">
                    {product.title}, ETB {product.price.toLocaleString('en-US')}
                    {product.negotiable ? ', negotiable' : ''}
                </p>

                {product.image_url && (
                    <img src={product.image_url} alt={product.title} className="mx-auto mt-6 aspect-square w-48 rounded-3xl object-cover shadow-sm" />
                )}

                <div className="bg-muted/60 mt-6 flex items-center gap-2 rounded-full py-2 pr-2 pl-4">
                    <span className="min-w-0 flex-1 truncate text-left text-sm">{shareUrl}</span>
                    <button
                        type="button"
                        onClick={copy}
                        className="bg-foreground text-background inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold"
                    >
                        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                        {copied ? 'Copied' : 'Copy link'}
                    </button>
                </div>
                <p className="text-muted-foreground mt-3 text-sm">Share the link on Telegram or WhatsApp to reach buyers faster.</p>

                <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                    <Link
                        href={product.url}
                        className="bg-brand text-black hover:bg-brand-hover inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 font-semibold transition"
                    >
                        <Eye className="h-4 w-4" /> View listing
                    </Link>
                    <Link href={route('products.create')} className="hover:bg-accent inline-flex items-center justify-center gap-2 rounded-full border px-6 py-3 font-semibold">
                        <Plus className="h-4 w-4" /> Post another
                    </Link>
                </div>
            </div>
        </AppLayout>
    );
}

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import React, { useEffect, useRef, useState } from 'react';

import {
    ArrowDownTrayIcon,
    ChatBubbleLeftIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    HeartIcon,
    HomeIcon,
    XMarkIcon,
} from '@heroicons/react/24/outline';

const ProductDetails: React.FC<{ product: any }> = ({ product: serverProduct }) => {
    // ... existing state and ref declarations remain the same ...
    const [isFavorite, setIsFavorite] = useState(false);
    const [activeImageIndex, setActiveImageIndex] = useState(0);
    const [showZoomedImage, setShowZoomedImage] = useState(false);
    const [newComment, setNewComment] = useState('');
    const [showFullContact, setShowFullContact] = useState({
        phone: false,
        email: false,
    });
    const [isClient, setIsClient] = useState(false);
    const galleryRef = useRef<HTMLDivElement>(null);
    const carouselRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setIsClient(true);
    }, []);

    const product = {
        id: serverProduct.id,
        title: serverProduct.title,
        price: serverProduct.price,
        description: serverProduct.description,
        condition: serverProduct.condition,
        location: serverProduct.location,
        category: serverProduct.category,
        images: serverProduct.image?.map((img: any) => img.path) || [],
        postedAt: 'Just now',
        seller: {
            name: serverProduct.seller_info.name,
            avatar: 'https://picsum.photos/seed/seller/100/100 ',
            rating: 0,
            listings: 0,
            phone: '+1 (555) 123-4567',
            email: serverProduct.seller_info.email,
            memberSince: serverProduct.seller_info.member_since,
        },
    };

    const [comments, setComments] = useState([
        {
            id: 1,
            author: 'Hana',
            avatar: 'https://picsum.photos/seed/user1/100/100 ',
            text: 'Great condition! Is the charger included?',
            date: '2 hours ago',
        },
        {
            id: 2,
            author: 'Emsh',
            avatar: 'https://picsum.photos/seed/user2/100/100 ',
            text: 'Price negotiable?',
            date: '5 hours ago',
        },
    ]);

    const handleGalleryScroll = (direction: 'left' | 'right') => {
        if (galleryRef.current) {
            const scrollAmount = direction === 'left' ? -300 : 300;
            galleryRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
        }
    };

    const handleCarouselNavigation = (direction: 'prev' | 'next') => {
        const newIndex =
            direction === 'prev'
                ? (activeImageIndex - 1 + product.images.length) % product.images.length
                : (activeImageIndex + 1) % product.images.length;

        setActiveImageIndex(newIndex);
    };

    const handleCommentSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newComment.trim()) return;
        const newCommentObj = {
            id: Date.now(),
            author: 'You',
            avatar: product.seller.avatar,
            text: newComment,
            date: 'Just now',
        };
        setComments([newCommentObj, ...comments]);
        setNewComment('');
    };

    const toggleContactVisibility = (type: 'phone' | 'email') => {
        setShowFullContact((prev) => ({ ...prev, [type]: !prev[type] }));
    };

    const handleDownloadImage = (imageUrl: string) => {
        if (!isClient) return;
        const link = document.createElement('a');
        link.href = imageUrl;
        link.download = `item-image-${Date.now()}.jpg`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <AppLayout>
            <div className="min-h-screen bg-white dark:bg-black">
                {/* Header */}
                <header className="sticky top-0 z-50 border-b border-black/10 bg-white/80 backdrop-blur-xl dark:border-white/10 dark:bg-black/80">
                    <div className="container mx-auto flex h-16 items-center justify-between px-4">
                        <a href={route('home')}>
                            <button className="rounded-lg p-2 transition-all hover:bg-black/5 dark:hover:bg-white/10">
                                <HomeIcon className="h-6 w-6 text-black dark:text-white" />
                            </button>
                        </a>
                        <h1 className="max-w-[50vw] truncate text-3xl font-medium text-black dark:text-white">{product.title}</h1>
                        <button
                            onClick={() => setIsFavorite(!isFavorite)}
                            className="rounded-lg p-2 transition-all hover:bg-black/5 dark:hover:bg-white/10"
                        >
                            <HeartIcon
                                className={`h-6 w-6 transition-colors ${isFavorite ? 'fill-current text-red-500' : 'text-black dark:text-white'}`}
                            />
                        </button>
                    </div>
                </header>

                <main className="container mx-auto px-4 py-8">
                    <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
                        {/* Main Content */}
                        <div className="space-y-8">
                            {/* Image Gallery */}
                            <div className="group relative overflow-hidden rounded-2xl border-amber-50 bg-black dark:bg-black/80">
                                <div
                                    ref={carouselRef}
                                    className="flex h-[600px] w-full flex-nowrap overflow-hidden transition-transform duration-500 ease-in-out"
                                    style={{ transform: `translateX(-${activeImageIndex * 100}%)` }}
                                >
                                    {product.images.map((image: string, index: number) => (
                                        <div
                                            key={index}
                                            className="relative flex h-full w-full min-w-full flex-shrink-0 items-center justify-center"
                                            onClick={() => setShowZoomedImage(true)}
                                        >
                                            <img
                                                src={image}
                                                alt={`${product.title} - View ${index + 1}`}
                                                className="h-full w-full object-contain p-8 transition-transform duration-300 group-hover:scale-105"
                                            />
                                            <button
                                                onClick={() => handleDownloadImage(image)}
                                                className="absolute right-4 bottom-4 rounded-full bg-white/80 p-2 backdrop-blur-sm transition-transform hover:scale-105 dark:bg-black/80"
                                            >
                                                <ArrowDownTrayIcon className="h-5 w-5 text-black dark:text-white" />
                                            </button>
                                        </div>
                                    ))}
                                </div>

                                {/* Navigation Arrows */}
                                <div className="absolute inset-0 flex items-center justify-between px-4">
                                    <button
                                        onClick={() => handleCarouselNavigation('prev')}
                                        className="rounded-full bg-white/80 p-3 backdrop-blur-sm transition-transform hover:scale-105 dark:bg-black/80"
                                    >
                                        <ChevronLeftIcon className="h-6 w-6 text-black dark:text-white" />
                                    </button>
                                    <button
                                        onClick={() => handleCarouselNavigation('next')}
                                        className="rounded-full bg-white/80 p-3 backdrop-blur-sm transition-transform hover:scale-105 dark:bg-black/80"
                                    >
                                        <ChevronRightIcon className="h-6 w-6 text-black dark:text-white" />
                                    </button>
                                </div>

                                {/* Thumbnails */}
                                <div className="absolute right-0 bottom-4 left-0 flex justify-center gap-2 overflow-x-auto px-4">
                                    {product.images.map((image: string, index: number) => (
                                        <button
                                            key={index}
                                            onClick={() => setActiveImageIndex(index)}
                                            className={`h-16 w-16 overflow-hidden rounded-lg border-2 transition-all ${
                                                activeImageIndex === index
                                                    ? 'border-black dark:border-white'
                                                    : 'border-transparent opacity-70 hover:opacity-100'
                                            }`}
                                        >
                                            <img src={image} className="h-full w-full object-cover" alt={`Thumbnail ${index + 1}`} />
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Product Info */}
                            <div className="space-y-6">
                                <div className="border-b border-black/10 pb-6 dark:border-white/10">
                                    <div className="justify-centermt-4 flex items-center gap-4">
                                        <span className="mx-auto text-4xl font-semibold text-black dark:text-white">ETB {product.price}</span>
                                        <span className="bg-black/10 px-3 py-1 text-sm not-last:rounded-full dark:bg-white/10">
                                            {product.condition}
                                        </span>
                                    </div>
                                </div>

                                <div className="space-y-6">
                                    <section>
                                        <h2 className="mb-4 text-2xl font-semibold text-black dark:text-white">Description</h2>
                                        <p className="text-black/80 dark:text-white/80">{product.description}</p>
                                    </section>

                                    <section>
                                        <h2 className="mb-4 text-2xl font-semibold text-black dark:text-white">Features</h2>
                                        <div className="grid gap-3 md:grid-cols-2">
                                            {['Bluetooth 5.0', 'Noise Cancellation', '24h Battery', 'Touch Controls'].map((feature, i) => (
                                                <div
                                                    key={i}
                                                    className="flex items-center gap-3 rounded-lg border border-black/10 p-4 dark:border-white/10"
                                                >
                                                    <div className="h-2 w-2 rounded-full bg-black dark:bg-white" />
                                                    <span className="text-black dark:text-white">{feature}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </section>
                                </div>
                            </div>
                        </div>

                        {/* Sidebar */}
                        <div className="space-y-8 lg:sticky lg:top-8 lg:h-[calc(100vh-4rem)] lg:overflow-y-auto">
                            {/* Seller Card */}
                            <div className="rounded-2xl border border-black/10 p-6 dark:border-white/10">
                                <h2 className="mb-6 text-2xl font-semibold text-black dark:text-white">Seller</h2>
                                <div className="flex items-center gap-4">
                                    <div className="relative">
                                        <img
                                            src={product.seller.avatar}
                                            alt={product.seller.name}
                                            className="h-16 w-16 rounded-full border-2 border-black/10 dark:border-white/10"
                                        />
                                        <div className="absolute right-0 bottom-0 h-3 w-3 rounded-full bg-green-500 ring-2 ring-white dark:ring-black" />
                                    </div>
                                    <div>
                                        <p className="text-lg font-medium text-black dark:text-white">{product.seller.name}</p>
                                        <p className="text-black/80 dark:text-white/80">{product.location}</p>
                                    </div>
                                </div>

                                <div className="mt-6 space-y-4">
                                    <div className="rounded-lg border border-black/10 p-4 dark:border-white/10">
                                        <div className="flex items-center justify-between">
                                            <span className="text-black/80 dark:text-white/80">Phone</span>
                                            <button onClick={() => toggleContactVisibility('phone')} className="text-black dark:text-white">
                                                {showFullContact.phone ? product.seller.phone : 'Show'}
                                            </button>
                                        </div>
                                    </div>
                                    <div className="rounded-lg border border-black/10 p-4 dark:border-white/10">
                                        <div className="flex items-center justify-between">
                                            <span className="text-black/80 dark:text-white/80">Email</span>
                                            <button onClick={() => toggleContactVisibility('email')} className="text-black dark:text-white">
                                                {showFullContact.email ? product.seller.email : 'Show'}
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                <Button className="mt-6 h-12 w-full rounded-lg bg-black text-white hover:bg-black/80 dark:bg-white dark:text-black dark:hover:bg-white/80">
                                    <ChatBubbleLeftIcon className="mr-2 h-5 w-5" />
                                    Message Seller
                                </Button>
                            </div>

                            {/* Q&A */}
                            <div className="rounded-2xl border border-black/10 p-6 dark:border-white/10">
                                <h2 className="mb-6 text-2xl font-semibold text-black dark:text-white">Q&A</h2>
                                <form onSubmit={handleCommentSubmit} className="mb-6">
                                    <div className="flex gap-4">
                                        <Input
                                            placeholder="Ask a question..."
                                            value={newComment}
                                            onChange={(e) => setNewComment(e.target.value)}
                                            className="flex-1 rounded-lg border-black/30 bg-transparent dark:border-white/30"
                                        />
                                        <Button
                                            type="submit"
                                            className="rounded-lg bg-black text-white hover:bg-black/80 dark:bg-white dark:text-black dark:hover:bg-white/80"
                                        >
                                            Ask
                                        </Button>
                                    </div>
                                </form>

                                <div className="space-y-6">
                                    {comments.map((comment) => (
                                        <div key={comment.id} className="group flex items-start gap-4">
                                            <img
                                                src={comment.avatar}
                                                alt={comment.author}
                                                className="h-10 w-10 rounded-full border-2 border-black/10 dark:border-white/10"
                                            />
                                            <div className="flex-1 rounded-lg border border-black/10 p-4 transition-colors group-hover:border-black/30 dark:border-white/10 dark:group-hover:border-white/30">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-medium text-black dark:text-white">{comment.author}</span>
                                                    <span className="text-sm text-black/50 dark:text-white/50">{comment.date}</span>
                                                </div>
                                                <p className="mt-2 text-black/80 dark:text-white/80">{comment.text}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </main>

                {/* Zoom Modal */}
                {showZoomedImage && (
                    <div
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-2xl"
                        onClick={() => setShowZoomedImage(false)}
                    >
                        <div className="relative max-h-[90vh] w-full max-w-6xl" onClick={(e) => e.stopPropagation()}>
                            <img src={product.images[activeImageIndex]} className="h-auto max-h-[80vh] w-full object-contain" alt="Zoomed view" />
                            <div className="absolute top-4 right-4 flex gap-2">
                                <button
                                    onClick={() => handleDownloadImage(product.images[activeImageIndex])}
                                    className="rounded-full bg-white/10 p-3 backdrop-blur-sm transition-transform hover:scale-105 dark:bg-black/10"
                                >
                                    <ArrowDownTrayIcon className="h-6 w-6 text-white dark:text-black" />
                                </button>
                                <button
                                    className="rounded-full bg-white/10 p-3 backdrop-blur-sm transition-transform hover:scale-105 dark:bg-black/10"
                                    onClick={() => setShowZoomedImage(false)}
                                >
                                    <XMarkIcon className="h-6 w-6 text-white dark:text-black" />
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
};

export default ProductDetails;

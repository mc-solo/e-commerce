import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import {
    ArrowLeftIcon,
    ChatBubbleLeftIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    EnvelopeIcon,
    HeartIcon,
    MagnifyingGlassIcon,
    PencilIcon,
    PhoneIcon,
    ShareIcon,
    TrashIcon,
    UserCircleIcon,
    XMarkIcon,
} from '@heroicons/react/24/outline';
import React, { useRef, useState } from 'react';

const ProductDetails: React.FC = () => {
    const [isFavorite, setIsFavorite] = useState(false);
    const [activeImageIndex, setActiveImageIndex] = useState(0);
    const [showZoomedImage, setShowZoomedImage] = useState(false);
    const [newComment, setNewComment] = useState('');
    const [showFullContact, setShowFullContact] = useState({
        phone: false,
        email: false,
    });
    const galleryRef = useRef<HTMLDivElement>(null);

    const product = {
        id: 1,
        title: 'Wireless Bluetooth Headphones',
        price: 'ETB 89.99',
        description: 'High-quality wireless headphones with noise cancellation and 24hr battery life. Perfect for commuting and travel.',
        condition: 'New',
        location: 'New York, NY',
        category: 'Electronics',
        images: [
            'https://picsum.photos/seed/headphones1/1200/800',
            'https://picsum.photos/seed/headphones2/1200/800',
            'https://picsum.photos/seed/headphones3/1200/800',
        ],
        postedAt: '2 hours ago',
        seller: {
            name: 'Alex Johnson',
            avatar: 'https://picsum.photos/seed/seller/100/100',
            rating: 4.8,
            listings: 12,
            phone: '+1 (555) 123-4567',
            email: 'alex@example.com',
            memberSince: '2021',
        },
    };

    const [comments, setComments] = useState([
        {
            id: 1,
            author: 'Sarah',
            avatar: 'https://picsum.photos/seed/user1/100/100',
            text: 'Great condition! Is the charger included?',
            date: '2 hours ago',
        },
        {
            id: 2,
            author: 'Mike',
            avatar: 'https://picsum.photos/seed/user2/100/100',
            text: 'Price negotiable?',
            date: '5 hours ago',
        },
    ]);

    const handleGalleryScroll = (direction: 'left' | 'right') => {
        if (galleryRef.current) {
            const scrollAmount = direction === 'left' ? -window.innerWidth : window.innerWidth;
            galleryRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
        }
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

    return (
        <AppLayout>
            <div className="container mx-auto pt-8 pb-8">
                {/* Product Header Section */}
                <section className="mb-6">
                    <div className="flex flex-col gap-4">
                        <div className="flex items-center gap-2">
                            <button onClick={() => window.history.back()} className="text-primary hover:text-primary/80 transition-colors mb-6 ml-4">
                                <ArrowLeftIcon className="h-6 w-6" />
                            </button>
                            <div className="flex-1">
                                <h1 className="overflow-hidden text-center text-2xl font-bold tracking-tight text-ellipsis whitespace-nowrap">
                                    {product.title}
                                </h1>
                                <p className="text-muted-foreground mt-1 text-center">{product.location}</p>
                            </div>
                            
                        </div>

                        <div className="flex items-center justify-center">
                            <span className="text-primary text-3xl font-bold ml-16">{product.price} </span>
                            <span>
                                <button
                                    onClick={() => setIsFavorite(!isFavorite)}
                                    className={`rounded-full p-2 transition-colors ml-4 ${
                                        isFavorite ? 'text-red-500 hover:text-red-600' : 'text-muted-foreground hover:text-primary'
                                    }`}
                                    aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                                >
                                    <HeartIcon className="h-6 w-6" fill={isFavorite ? 'currentColor' : 'none'} />
                                </button>
                            </span>
                        </div>
                    </div>
                </section>

                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                    {/* Main Content (65% width) */}
                    <div className="space-y-6 lg:col-span-8">
                        {/* Image Gallery */}
                        <div className="bg-muted relative overflow-hidden rounded-sm">
                            <div
                                ref={galleryRef}
                                className="scrollbar-hide flex snap-x snap-mandatory overflow-x-hidden"
                                style={{ scrollSnapType: 'x mandatory' }}
                            >
                                {product.images.map((image, index) => (
                                    <div key={index} className="w-full flex-shrink-0 snap-center" style={{ scrollSnapAlign: 'start' }}>
                                        <div
                                            className="bg-muted/50 group relative aspect-[4/3] cursor-pointer overflow-hidden rounded-xl"
                                            onClick={() => setShowZoomedImage(true)}
                                        >
                                            <img src={image} alt={`${product.title} - View ${index + 1}`} className="h-full w-full object-cover" />
                                            <div className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition-opacity group-hover:opacity-100">
                                                <MagnifyingGlassIcon className="h-12 w-12 text-white" />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Gallery Navigation */}
                            <div className="pointer-events-none absolute inset-0 flex items-center justify-between px-4">
                                <button
                                    onClick={() => handleGalleryScroll('left')}
                                    className="bg-background/80 hover:bg-background/90 pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full shadow-md backdrop-blur-sm transition-colors"
                                    aria-label="Previous image"
                                >
                                    <ChevronLeftIcon className="h-5 w-5" />
                                </button>
                                <button
                                    onClick={() => handleGalleryScroll('right')}
                                    className="bg-background/80 hover:bg-background/90 pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full shadow-md backdrop-blur-sm transition-colors"
                                    aria-label="Next image"
                                >
                                    <ChevronRightIcon className="h-5 w-5" />
                                </button>
                            </div>
                        </div>

                        {/* Product Description */}
                        <div className="bg-card rounded-xl p-6 shadow-sm">
                            <h2 className="mb-4 text-xl font-semibold">Product Description</h2>
                            <p className="text-muted-foreground mb-6 leading-relaxed">{product.description}</p>

                            <div className="space-y-4">
                                <h3 className="text-lg font-medium">Key Features</h3>
                                <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                    <li className="flex items-start gap-2">
                                        <span className="text-primary mt-1">•</span>
                                        <span>Bluetooth 5.0 connectivity</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <span className="text-primary mt-1">•</span>
                                        <span>Active noise cancellation</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <span className="text-primary mt-1">•</span>
                                        <span>24-hour battery life</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <span className="text-primary mt-1">•</span>
                                        <span>Touch controls</span>
                                    </li>
                                </ul>
                            </div>
                        </div>

                        {/* Mobile QA Section */}
                        <div className="lg:hidden">
                            <div className="bg-card mb-6 rounded-xl p-6 shadow-sm">
                                <h2 className="mb-4 flex items-center gap-2 text-xl font-semibold">
                                    <ChatBubbleLeftIcon className="h-5 w-5" />
                                    Questions & Answers
                                </h2>
                                <form onSubmit={handleCommentSubmit} className="mb-6">
                                    <div className="flex items-start gap-3">
                                        <div className="bg-muted h-10 w-10 shrink-0 rounded-full"></div>
                                        <div className="flex-1">
                                            <Input
                                                placeholder="Ask a question..."
                                                value={newComment}
                                                onChange={(e) => setNewComment(e.target.value)}
                                                className="mb-2"
                                            />
                                            <Button type="submit" size="sm">
                                                Post Question
                                            </Button>
                                        </div>
                                    </div>
                                </form>
                                <div className="max-h-[400px] space-y-4 overflow-y-auto">
                                    {comments.map((comment) => (
                                        <div key={comment.id} className="flex items-start gap-3">
                                            <img src={comment.avatar} alt={comment.author} className="h-10 w-10 shrink-0 rounded-full object-cover" />
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <span className="font-medium">{comment.author}</span>
                                                    <span className="text-muted-foreground text-xs">{comment.date}</span>
                                                </div>
                                                <p className="text-sm">{comment.text}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right Sidebar (35% width) */}
                    <div className="space-y-6 lg:col-span-4">
                        {/* Desktop QA Section */}
                        <div className="bg-card hidden rounded-xl p-6 shadow-sm lg:block">
                            <h2 className="mb-4 flex items-center gap-2 text-xl font-semibold">
                                <ChatBubbleLeftIcon className="h-5 w-5" />
                                Questions & Answers
                            </h2>
                            <form onSubmit={handleCommentSubmit} className="mb-6">
                                <div className="flex items-start gap-3">
                                    <div className="bg-muted h-10 w-10 shrink-0 rounded-full"></div>
                                    <div className="flex-1">
                                        <Input
                                            placeholder="Ask a question..."
                                            value={newComment}
                                            onChange={(e) => setNewComment(e.target.value)}
                                            className="mb-2"
                                        />
                                        <Button type="submit" size="sm">
                                            Post Question
                                        </Button>
                                    </div>
                                </div>
                            </form>
                            <div className="max-h-[500px] space-y-4 overflow-y-auto pr-2">
                                {comments.map((comment) => (
                                    <div key={comment.id} className="flex items-start gap-3">
                                        <img src={comment.avatar} alt={comment.author} className="h-10 w-10 shrink-0 rounded-full object-cover" />
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="font-medium">{comment.author}</span>
                                                <span className="text-muted-foreground text-xs">{comment.date}</span>
                                            </div>
                                            <p className="text-sm">{comment.text}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Seller Info */}
                        <div className="bg-card rounded-xl p-6 shadow-sm">
                            <h2 className="mb-4 text-xl font-semibold">Seller Information</h2>
                            <div className="mb-4 flex items-center gap-4">
                                <img src={product.seller.avatar} alt={product.seller.name} className="h-12 w-12 rounded-full object-cover" />
                                <div>
                                    <p className="font-medium">{product.seller.name}</p>
                                    <div className="text-muted-foreground flex items-center gap-2 text-sm">
                                        <span>{product.seller.listings} active listings</span>
                                        <span>•</span>
                                        <span>Rating: {product.seller.rating}/5</span>
                                    </div>
                                </div>
                            </div>
                            <div className="space-y-3">
                                <div
                                    className="bg-muted/50 hover:bg-muted/70 flex cursor-pointer items-center gap-3 rounded-lg p-3 transition-colors"
                                    onClick={() => toggleContactVisibility('phone')}
                                >
                                    <PhoneIcon className="text-muted-foreground h-5 w-5" />
                                    <span className="select-none">
                                        {showFullContact.phone
                                            ? product.seller.phone
                                            : product.seller.phone.replace(/(\d{3})\d{4}(\d{4})/, '$1***$2')}
                                    </span>
                                </div>
                                <div
                                    className="bg-muted/50 hover:bg-muted/70 flex cursor-pointer items-center gap-3 rounded-lg p-3 transition-colors"
                                    onClick={() => toggleContactVisibility('email')}
                                >
                                    <EnvelopeIcon className="text-muted-foreground h-5 w-5" />
                                    <span className="select-none">
                                        {showFullContact.email ? product.seller.email : product.seller.email.replace(/(.{3}).*@(.*)/, '$1***@$2')}
                                    </span>
                                </div>
                                <div className="bg-muted/50 flex items-center gap-3 rounded-lg p-3">
                                    <UserCircleIcon className="text-muted-foreground h-5 w-5" />
                                    <span>Member since {product.seller.memberSince}</span>
                                </div>
                            </div>
                            <Button className="mt-4 w-full">Send Message</Button>
                        </div>
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                    <Button variant="outline" className="flex-1">
                        <ShareIcon className="mr-2 h-4 w-4" />
                        Share
                    </Button>
                    <Button variant="outline" className="flex-1">
                        <PencilIcon className="mr-2 h-4 w-4" />
                        Edit
                    </Button>
                    <Button variant="default" className="flex-1 cursor-pointer bg-red-600 text-white hover:bg-red-500">
                        <TrashIcon className="mr-2 h-4 w-4" />
                        Delete
                    </Button>
                </div>
            </div>

            {/* Image Zoom Modal */}
            {showZoomedImage && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setShowZoomedImage(false)}>
                    <div className="relative max-h-[90vh] w-full max-w-4xl overflow-hidden rounded-xl" onClick={(e) => e.stopPropagation()}>
                        <img src={product.images[activeImageIndex]} alt="Zoomed view" className="h-auto max-h-[80vh] w-full object-contain" />
                        <button
                            className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white"
                            onClick={() => setShowZoomedImage(false)}
                        >
                            <XMarkIcon className="h-6 w-6" />
                        </button>
                    </div>
                </div>
            )}
        </AppLayout>
    );
};

export default ProductDetails;

import AppLayout from '@/layouts/app-layout';
import React, { useState, useRef } from 'react';
import { Link } from '@inertiajs/react';
import { 
  ArrowLeftIcon, 
  ShareIcon, 
  PencilIcon, 
  TrashIcon,
  HeartIcon,
  ChatBubbleLeftIcon,
  EnvelopeIcon,
  PhoneIcon,
  UserCircleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  XMarkIcon,
  MagnifyingGlassIcon
} from '@heroicons/react/24/outline';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const ProductDetails: React.FC = () => {
  const [isFavorite, setIsFavorite] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [showZoomedImage, setShowZoomedImage] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [showFullContact, setShowFullContact] = useState({
    phone: false,
    email: false
  });
  const [comments, setComments] = useState([
    {
      id: 1,
      author: "Sarah",
      avatar: "https://picsum.photos/seed/user1/100/100",
      text: "Great condition! Is the charger included?",
      date: "2 hours ago"
    },
    {
      id: 2,
      author: "Mike",
      avatar: "https://picsum.photos/seed/user2/100/100",
      text: "Price negotiable?",
      date: "5 hours ago"
    }
  ]);

  const galleryRef = useRef<HTMLDivElement>(null);

  const product = {
    id: 1,
    title: "Wireless Bluetooth Headphones",
    price: "$89.99",
    description: "High-quality wireless headphones with noise cancellation and 24hr battery life. Perfect for commuting and travel.",
    condition: "New",
    location: "New York, NY",
    category: "Electronics",
    images: [
      "https://picsum.photos/seed/headphones1/1200/800",
      "https://picsum.photos/seed/headphones2/1200/800",
      "https://picsum.photos/seed/headphones3/1200/800"
    ],
    postedAt: "2 hours ago",
    seller: {
      name: "Alex Johnson",
      avatar: "https://picsum.photos/seed/seller/100/100",
      rating: 4.8,
      listings: 12,
      phone: "+1 (555) 123-4567",
      email: "alex@example.com",
      memberSince: "2021"
    }
  };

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
      author: "You",
      avatar: product.seller.avatar,
      text: newComment,
      date: "Just now"
    };

    setComments([newCommentObj, ...comments]);
    setNewComment('');
  };

  const toggleContactVisibility = (type: 'phone' | 'email') => {
    setShowFullContact(prev => ({ ...prev, [type]: !prev[type] }));
  };

  return (
    <AppLayout>
      <div className="container mx-auto px-4 py-8">
        {/* Back Button */}
        <div className="mb-6">
          <Link 
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
          >
            <ArrowLeftIcon className="h-4 w-4" />
            Back to Home
          </Link>
        </div>

        {/* Product Header */}
        <div className="mb-8">
          <div className="flex flex-col items-center text-center">
            <h1 className="text-2xl sm:text-3xl font-bold mb-2">{product.title}</h1>
            <div className="flex items-center gap-3">
              <span className="text-2xl font-bold text-primary">{product.price}</span>
              <span className="px-3 py-1 bg-primary/10 dark:bg-primary/20 rounded-full text-sm">
                {product.condition}
              </span>
            </div>
          </div>
        </div>

        {/* Image Gallery */}
        <div className="mb-8 relative">
          <div 
            ref={galleryRef}
            className="flex overflow-x-auto snap-x snap-mandatory scrollbar-hide"
            style={{ scrollSnapType: 'x mandatory' }}
          >
            {product.images.map((image, index) => (
              <div 
                key={index}
                className="w-full flex-shrink-0 snap-center"
                style={{ scrollSnapAlign: 'start' }}
              >
                <div 
                  className="relative aspect-[4/3] rounded-xl overflow-hidden bg-muted cursor-pointer group"
                  onClick={() => setShowZoomedImage(true)}
                >
                  <img 
                    src={image} 
                    alt={`${product.title} - View ${index + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <MagnifyingGlassIcon className="h-12 w-12 text-white" />
                  </div>
                </div>
              </div>
            ))}
          </div>
          
          {/* Gallery Navigation */}
          <div className="absolute inset-0 flex items-center justify-between px-4">
            <button
              onClick={() => handleGalleryScroll('left')}
              className="h-10 w-10 rounded-full bg-background/80 backdrop-blur-sm shadow-md hover:bg-background/90 transition-colors flex items-center justify-center"
              aria-label="Previous image"
            >
              <ChevronLeftIcon className="h-5 w-5" />
            </button>
            <button
              onClick={() => handleGalleryScroll('right')}
              className="h-10 w-10 rounded-full bg-background/80 backdrop-blur-sm shadow-md hover:bg-background/90 transition-colors flex items-center justify-center"
              aria-label="Next image"
            >
              <ChevronRightIcon className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Product Details */}
          <div className="lg:col-span-2">
            {/* Product Description */}
            <div className="bg-card rounded-xl p-6 mb-6">
              <h2 className="text-xl font-semibold mb-4">Product Description</h2>
              <p className="text-muted-foreground mb-6 leading-relaxed">
                {product.description}
              </p>
              
              <div className="space-y-4">
                <h3 className="text-lg font-medium">Key Features</h3>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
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

            {/* Seller Info */}
            <div className="bg-card rounded-xl p-6 mb-6">
              <h2 className="text-xl font-semibold mb-4">Seller Information</h2>
              <div className="flex items-center gap-4 mb-4">
                <img 
                  src={product.seller.avatar} 
                  alt={product.seller.name}
                  className="h-12 w-12 rounded-full object-cover"
                />
                <div>
                  <p className="font-medium">{product.seller.name}</p>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span>{product.seller.listings} active listings</span>
                    <span>•</span>
                    <span>Rating: {product.seller.rating}/5</span>
                  </div>
                </div>
              </div>
              
              <div className="space-y-3">
                <div 
                  className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg cursor-pointer hover:bg-muted/70 transition-colors"
                  onClick={() => toggleContactVisibility('phone')}
                >
                  <PhoneIcon className="h-5 w-5 text-muted-foreground" />
                  <span className="select-none">
                    {showFullContact.phone ? 
                      product.seller.phone : 
                      product.seller.phone.replace(/(\d{3})\d{4}(\d{4})/, '$1***$2')}
                  </span>
                </div>
                
                <div 
                  className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg cursor-pointer hover:bg-muted/70 transition-colors"
                  onClick={() => toggleContactVisibility('email')}
                >
                  <EnvelopeIcon className="h-5 w-5 text-muted-foreground" />
                  <span className="select-none">
                    {showFullContact.email ? 
                      product.seller.email : 
                      product.seller.email.replace(/(.{3}).*@(.*)/, '$1***@$2')}
                  </span>
                </div>

                <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                  <UserCircleIcon className="h-5 w-5 text-muted-foreground" />
                  <span>Member since {product.seller.memberSince}</span>
                </div>
              </div>
              
              <Button className="w-full mt-4">Send Message</Button>
            </div>
          </div>

          {/* Q&A Section */}
          <div className="lg:col-span-1">
            <div className="bg-card rounded-xl p-6">
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <ChatBubbleLeftIcon className="h-5 w-5" />
                Questions & Answers
              </h2>
              
              <form onSubmit={handleCommentSubmit} className="mb-6">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-full bg-muted shrink-0"></div>
                  <div className="flex-1">
                    <Input
                      placeholder="Ask a question..."
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      className="mb-2"
                    />
                    <Button type="submit" size="sm">Post Question</Button>
                  </div>
                </div>
              </form>
              
              <div className="space-y-4 max-h-[600px] overflow-y-auto">
                {comments.map((comment) => (
                  <div key={comment.id} className="flex items-start gap-3">
                    <img 
                      src={comment.avatar} 
                      alt={comment.author}
                      className="h-10 w-10 rounded-full object-cover shrink-0"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{comment.author}</span>
                        <span className="text-xs text-muted-foreground">{comment.date}</span>
                      </div>
                      <p className="text-sm">{comment.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 mt-8">
          <Button variant="outline" className="flex-1">
            <ShareIcon className="h-4 w-4 mr-2" />
            Share
          </Button>
          <Button variant="outline" className="flex-1">
            <PencilIcon className="h-4 w-4 mr-2" />
            Edit
          </Button>
          <Button variant="destructive" className="flex-1">
            <TrashIcon className="h-4 w-4 mr-2" />
            Delete
          </Button>
        </div>

        {/* Image Zoom Modal */}
        {showZoomedImage && (
          <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4" onClick={() => setShowZoomedImage(false)}>
            <div className="relative max-w-4xl w-full max-h-[90vh] rounded-xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
              <img 
                src={product.images[activeImageIndex]} 
                alt="Zoomed view"
                className="w-full h-auto max-h-[80vh] object-contain"
              />
              <button 
                className="absolute top-4 right-4 h-10 w-10 rounded-full bg-black/50 text-white flex items-center justify-center"
                onClick={() => setShowZoomedImage(false)}
              >
                <XMarkIcon className="h-6 w-6" />
              </button>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default ProductDetails;
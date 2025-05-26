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
  ArrowDownTrayIcon,
  StarIcon,
  ExclamationCircleIcon
} from '@heroicons/react/24/outline';
import React, { useRef, useState, useEffect } from 'react';

const ProductDetails: React.FC = () => {
  const [isFavorite, setIsFavorite] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [showZoomedImage, setShowZoomedImage] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [showFullContact, setShowFullContact] = useState({
    phone: false,
    email: false,
  });
  const [activeTab, setActiveTab] = useState<'seller' | 'qa'>('seller');
  const galleryRef = useRef<HTMLDivElement>(null);
  const carouselRef = useRef<HTMLDivElement>(null);
  const [isClient, setIsClient] = useState(false);
  
  useEffect(() => {
    setIsClient(true);
  }, []);

  const product = {
    id: 1,
    title: 'Wireless Bluetooth Headphones',
    price: 'ETB 89.99',
    description: 'High-quality wireless headphones with noise cancellation and 24hr battery life. Perfect for commuting and travel.',
    condition: 'New',
    location: 'New York, NY',
    category: 'Electronics',
    images: [
      'https://picsum.photos/seed/headphones1/1200/800  ',
      'https://picsum.photos/seed/headphones2/1200/800  ',
      'https://picsum.photos/seed/headphones3/1200/800  ',
    ],
    postedAt: '2 hours ago',
    seller: {
      name: 'Alex Johnson',
      avatar: 'https://picsum.photos/seed/seller/100/100  ',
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
      avatar: 'https://picsum.photos/seed/user1/100/100  ',
      text: 'Great condition! Is the charger included?',
      date: '2 hours ago',
    },
    {
      id: 2,
      author: 'Mike',
      avatar: 'https://picsum.photos/seed/user2/100/100  ',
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
    const newIndex = direction === 'prev' 
      ? (activeImageIndex - 1 + product.images.length) % product.images.length
      : (activeImageIndex + 1) % product.images.length;
    setActiveImageIndex(newIndex);
    if (carouselRef.current) {
      const carouselWidth = carouselRef.current.offsetWidth;
      carouselRef.current.scrollTo({
        left: newIndex * carouselWidth,
        behavior: 'smooth'
      });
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

  const handleDownloadImage = (imageUrl: string) => {
    if (!isClient) return;
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `product-image-${Date.now()}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <AppLayout>
      <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
        {/* Modern Mobile Header */}
        <header className="lg:hidden px-4 py-4 bg-card shadow-sm sticky top-0 z-30 backdrop-blur-md">
          <div className="flex items-center justify-between">
            <button 
              onClick={() => window.history.back()} 
              className="p-2 rounded-full hover:bg-muted transition-colors"
              aria-label="Back"
            >
              <ArrowLeftIcon className="h-6 w-6" />
            </button>
            <h1 className="text-lg font-semibold truncate mx-4">{product.title}</h1>
            <button
              onClick={() => setIsFavorite(!isFavorite)}
              className={`p-2 rounded-full hover:bg-muted transition-colors ${
                isFavorite ? 'text-red-500' : 'text-muted-foreground'
              }`}
              aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            >
              <HeartIcon className="h-6 w-6" fill={isFavorite ? 'currentColor' : 'none'} />
            </button>
          </div>
        </header>

        <div className="container mx-auto px-4 pb-24 lg:pb-12">
          <div className="lg:grid lg:grid-cols-[45%_55%] lg:gap-10">
            {/* Left Sidebar - Enhanced Card Design */}
            <div className="sticky top-24 hidden lg:block">
              <div className="space-y-6">
                {/* Seller Card */}
                <div className="bg-card rounded-xl overflow-hidden shadow-lg border border-border/50">
                  <div className="p-6 border-b border-border">
                    <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                      <UserCircleIcon className="h-5 w-5 text-primary" />
                      Seller Information
                    </h2>
                    <div className="flex items-center gap-4 mb-6">
                      <div className="relative">
                        <img 
                          src={product.seller.avatar} 
                          alt={product.seller.name} 
                          className="h-16 w-16 rounded-full object-cover ring-2 ring-primary/30"
                        />
                        <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-green-500 ring-2 ring-background"></span>
                      </div>
                      <div>
                        <p className="font-semibold text-lg">{product.seller.name}</p>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                          <div className="flex items-center gap-1">
                            <StarIcon className="h-4 w-4 text-yellow-400" />
                            <span>{product.seller.rating}/5</span>
                          </div>
                          <span>•</span>
                          <span>{product.seller.listings} listings</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="space-y-3">
                      <div className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors">
                        <PhoneIcon className="text-muted-foreground h-5 w-5 shrink-0" />
                        <span className="truncate">
                          {showFullContact.phone
                            ? product.seller.phone
                            : product.seller.phone.replace(/(\d{3})\d{4}(\d{4})/, '$1***$2')}
                        </span>
                        <button 
                          onClick={() => toggleContactVisibility('phone')}
                          className="text-primary text-sm ml-2"
                        >
                          {showFullContact.phone ? 'Hide' : 'Show'}
                        </button>
                      </div>
                      
                      <div className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors">
                        <EnvelopeIcon className="text-muted-foreground h-5 w-5 shrink-0" />
                        <span className="truncate">
                          {showFullContact.email 
                            ? product.seller.email 
                            : product.seller.email.replace(/(.{3}).*@(.*)/, '$1***@$2')}
                        </span>
                        <button 
                          onClick={() => toggleContactVisibility('email')}
                          className="text-primary text-sm ml-2"
                        >
                          {showFullContact.email ? 'Hide' : 'Show'}
                        </button>
                      </div>
                      
                      <div className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors">
                        <UserCircleIcon className="text-muted-foreground h-5 w-5 shrink-0" />
                        <span>Member since {product.seller.memberSince}</span>
                      </div>
                    </div>
                  </div>
                  <div className="p-6">
                    <Button className="w-full h-12 bg-primary hover:bg-primary/90 flex items-center justify-center gap-2">
                      <ChatBubbleLeftIcon className="h-5 w-5" />
                      Send Message
                    </Button>
                  </div>
                </div>

                {/* QA Card */}
                <div className="bg-card rounded-xl overflow-hidden shadow-lg border border-border/50">
                  <div className="p-6 border-b border-border">
                    <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                      <ChatBubbleLeftIcon className="h-5 w-5 text-primary" />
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
                            className="mb-2 focus-visible:ring-primary"
                          />
                          <Button 
                            type="submit" 
                            size="sm" 
                            className="bg-primary hover:bg-primary/90"
                          >
                            Post Question
                          </Button>
                        </div>
                      </div>
                    </form>
                    
                    <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2">
                      {comments.map((comment) => (
                        <div 
                          key={comment.id} 
                          className="flex items-start gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors"
                        >
                          <img 
                            src={comment.avatar} 
                            alt={comment.author} 
                            className="h-10 w-10 shrink-0 rounded-full object-cover" 
                          />
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{comment.author}</span>
                              <span className="text-muted-foreground text-xs">{comment.date}</span>
                            </div>
                            <p className="text-sm mt-1">{comment.text}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="p-6">
                    <Button variant="outline" className="w-full h-12">
                      View All Questions
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Content Area */}
            <div className="space-y-6">
              {/* Image Gallery Carousel */}
              <div className="relative bg-muted rounded-xl overflow-hidden group">
                <div 
                  ref={carouselRef}
                  className="flex transition-transform duration-500 ease-in-out h-[400px] overflow-hidden"
                  style={{ transform: `translateX(-${activeImageIndex * 100}%)` }}
                >
                  {product.images.map((image, index) => (
                    <div 
                      key={index} 
                      className="w-full h-full flex-shrink-0 relative flex items-center justify-center"
                      onClick={() => setShowZoomedImage(true)}
                    >
                      <img 
                        src={image} 
                        alt={`${product.title} - View ${index + 1}`} 
                        className="h-full w-full object-contain p-4 transition-transform group-hover:scale-105 duration-300"
                      />
                      <button
                        onClick={() => handleDownloadImage(image)}
                        className="absolute bottom-4 right-4 bg-background/80 hover:bg-background text-primary rounded-full p-2 shadow-lg backdrop-blur-sm transition-transform hover:scale-105"
                        aria-label="Download image"
                      >
                        <ArrowDownTrayIcon className="h-5 w-5" />
                      </button>
                    </div>
                  ))}
                </div>
                
                {/* Navigation Buttons */}
                <button
                  onClick={() => handleCarouselNavigation('prev')}
                  className="absolute left-4 top-1/2 -translate-y-1/2 bg-background/70 hover:bg-background text-primary rounded-full p-2 shadow-lg backdrop-blur-sm transition-all hover:scale-105"
                  aria-label="Previous image"
                >
                  <ChevronLeftIcon className="h-6 w-6" />
                </button>
                <button
                  onClick={() => handleCarouselNavigation('next')}
                  className="absolute right-4 top-1/2 -translate-y-1/2 bg-background/70 hover:bg-background text-primary rounded-full p-2 shadow-lg backdrop-blur-sm transition-all hover:scale-105"
                  aria-label="Next image"
                >
                  <ChevronRightIcon className="h-6 w-6" />
                </button>
                
                {/* Thumbnail Strip */}
                <div className="absolute bottom-0 left-0 right-0 bg-black/30 backdrop-blur-sm p-2 flex justify-center gap-2 overflow-x-auto">
                  {product.images.map((image, index) => (
                    <button
                      key={index}
                      onClick={() => setActiveImageIndex(index)}
                      className={`h-12 w-12 rounded-md overflow-hidden transition-all ${
                        activeImageIndex === index 
                          ? 'ring-2 ring-primary scale-110' 
                          : 'opacity-70 hover:opacity-100 hover:scale-105'
                      }`}
                    >
                      <img 
                        src={image} 
                        alt={`Thumbnail ${index + 1}`} 
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
              
              {/* Product Details Card */}
              <div className="bg-card rounded-xl p-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
                  <div>
                    <h1 className="text-2xl font-bold">{product.title}</h1>
                    <div className="flex items-center gap-3 mt-2">
                      <p className="text-muted-foreground">{product.location}</p>
                      <span className="text-muted-foreground">•</span>
                      <span className="text-sm bg-primary/10 text-primary px-2 py-1 rounded">
                        {product.category}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsFavorite(!isFavorite)}
                    className={`self-start sm:self-auto rounded-full p-2 transition-colors ${
                      isFavorite ? 'text-red-500 hover:text-red-600' : 'text-muted-foreground hover:text-primary'
                    }`}
                    aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                  >
                    <HeartIcon className="h-6 w-6" fill={isFavorite ? 'currentColor' : 'none'} />
                  </button>
                </div>
                
                <div className="mt-4 flex flex-wrap items-center gap-4">
                  <span className="text-primary text-3xl font-bold">{product.price}</span>
                  <span className="bg-primary/10 text-primary text-sm font-medium px-3 py-1 rounded-full">
                    {product.condition}
                  </span>
                </div>
                
                <div className="mt-6">
                  <h2 className="text-lg font-semibold mb-3">Product Description</h2>
                  <p className="text-muted-foreground leading-relaxed">{product.description}</p>
                </div>
                
                <div className="mt-6">
                  <h3 className="text-lg font-semibold mb-4">Key Features</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      "Bluetooth 5.0 connectivity",
                      "Active noise cancellation",
                      "24-hour battery life",
                      "Touch controls"
                    ].map((feature, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <div className="h-2 w-2 rounded-full bg-primary"></div>
                        <span>{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              
              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3">
                <Button variant="outline" className="flex-1 h-12 group">
                  <ShareIcon className="mr-2 h-5 w-5 transition-transform group-hover:scale-110" />
                  Share
                </Button>
                <Button variant="outline" className="flex-1 h-12 group">
                  <PencilIcon className="mr-2 h-5 w-5 transition-transform group-hover:scale-110" />
                  Edit
                </Button>
                <Button 
                  variant="destructive" 
                  className="flex-1 h-12 bg-red-600 hover:bg-red-700 group"
                >
                  <TrashIcon className="mr-2 h-5 w-5 transition-transform group-hover:scale-110" />
                  Delete
                </Button>
              </div>
            </div>
          </div>
        </div>
        
        {/* Mobile QA & Seller Info Drawer */}
        <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-card shadow-lg rounded-t-2xl overflow-hidden z-20">
          <div className="flex border-b border-border">
            <button 
              className={`flex-1 py-3 font-medium flex items-center justify-center gap-2 ${
                activeTab === 'seller' 
                  ? 'text-primary border-b-2 border-primary' 
                  : 'text-muted-foreground'
              }`}
              onClick={() => setActiveTab('seller')}
            >
              <UserCircleIcon className="h-4 w-4" />
              Seller
            </button>
            <button 
              className={`flex-1 py-3 font-medium flex items-center justify-center gap-2 ${
                activeTab === 'qa' 
                  ? 'text-primary border-b-2 border-primary' 
                  : 'text-muted-foreground'
              }`}
              onClick={() => setActiveTab('qa')}
            >
              <ChatBubbleLeftIcon className="h-4 w-4" />
              Q&A
            </button>
          </div>
          
          <div className="p-4">
            {activeTab === 'seller' ? (
              <>
                <div className="flex items-center gap-3 mb-4">
                  <div className="relative">
                    <img 
                      src={product.seller.avatar} 
                      alt={product.seller.name} 
                      className="h-10 w-10 rounded-full object-cover"
                    />
                    <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-green-500 ring-2 ring-background"></span>
                  </div>
                  <div>
                    <p className="font-medium">{product.seller.name}</p>
                    <div className="text-muted-foreground text-xs flex items-center gap-2">
                      <span>{product.seller.listings} listings</span>
                      <span>•</span>
                      <div className="flex items-center gap-1">
                        <StarIcon className="h-3 w-3 text-yellow-400" />
                        <span>{product.seller.rating}/5</span>
                      </div>
                    </div>
                  </div>
                </div>
                
                <Button className="w-full mb-4">Send Message</Button>
                
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-3 rounded-lg bg-muted">
                    <PhoneIcon className="text-muted-foreground h-5 w-5" />
                    <div className="flex-1 min-w-0">
                      <p className="truncate">
                        {showFullContact.phone
                          ? product.seller.phone
                          : product.seller.phone.replace(/(\d{3})\d{4}(\d{4})/, '$1***$2')}
                      </p>
                    </div>
                    <button 
                      onClick={() => toggleContactVisibility('phone')}
                      className="text-primary text-sm"
                    >
                      {showFullContact.phone ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  
                  <div className="flex items-center gap-3 p-3 rounded-lg bg-muted">
                    <EnvelopeIcon className="text-muted-foreground h-5 w-5" />
                    <div className="flex-1 min-w-0">
                      <p className="truncate">
                        {showFullContact.email 
                          ? product.seller.email 
                          : product.seller.email.replace(/(.{3}).*@(.*)/, '$1***@$2')}
                      </p>
                    </div>
                    <button 
                      onClick={() => toggleContactVisibility('email')}
                      className="text-primary text-sm"
                    >
                      {showFullContact.email ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <form onSubmit={handleCommentSubmit} className="flex items-start gap-2 mb-4">
                  <Input
                    placeholder="Ask a question..."
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    className="flex-1"
                  />
                  <Button type="submit" size="sm" className="h-10">
                    Send
                  </Button>
                </form>
                
                <div className="space-y-3 max-h-[200px] overflow-y-auto">
                  {comments.map((comment) => (
                    <div 
                      key={comment.id} 
                      className="flex items-start gap-3 p-3 rounded-lg bg-muted"
                    >
                      <img 
                        src={comment.avatar} 
                        alt={comment.author} 
                        className="h-8 w-8 shrink-0 rounded-full object-cover" 
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm">{comment.author}</span>
                          <span className="text-xs text-muted-foreground">{comment.date}</span>
                        </div>
                        <p className="text-sm mt-1">{comment.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
        
        {/* Image Zoom Modal */}
        {showZoomedImage && (
          <div 
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
            onClick={() => setShowZoomedImage(false)}
          >
            <div 
              className="relative max-h-[90vh] w-full max-w-4xl overflow-hidden rounded-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <img 
                src={product.images[activeImageIndex]} 
                alt="Zoomed view" 
                className="h-auto max-h-[80vh] w-full object-contain"
              />
              <button
                className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
                onClick={() => setShowZoomedImage(false)}
              >
                <XMarkIcon className="h-6 w-6" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleDownloadImage(product.images[activeImageIndex]);
                }}
                className="absolute bottom-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
              >
                <ArrowDownTrayIcon className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default ProductDetails;
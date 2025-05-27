import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDownTrayIcon,
  ChatBubbleLeftIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HeartIcon,
  HomeIcon,
  XMarkIcon,
  ArrowsPointingOutIcon,
} from '@heroicons/react/24/outline';
import { motion, AnimatePresence } from 'framer-motion';

const ProductDetails: React.FC<{ product: any }> = ({ product: serverProduct }) => {
  const [isFavorite, setIsFavorite] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [showZoomedImage, setShowZoomedImage] = useState(false);
  // Removed comment state as Q&A section is no longer needed
  const [showFullContact, setShowFullContact] = useState({ phone: false, email: false });
  const [isClient, setIsClient] = useState(false);
  const [hoverPreview, setHoverPreview] = useState<number | null>(null);
  const galleryRef = useRef<HTMLDivElement>(null);
  const carouselRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const thumbnailsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsClient(true);

    const handleEscKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowZoomedImage(false);
    };

    window.addEventListener('keydown', handleEscKey);
    return () => window.removeEventListener('keydown', handleEscKey);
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


  const handleGalleryScroll = (direction: 'left' | 'right') => {
    if (thumbnailsRef.current) {
      const scrollAmount = direction === 'left' ? -200 : 200;
      thumbnailsRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  const handleCarouselNavigation = (direction: 'prev' | 'next') => {
    const newIndex =
      direction === 'prev'
        ? (activeImageIndex - 1 + product.images.length) % product.images.length
        : (activeImageIndex + 1) % product.images.length;
    setActiveImageIndex(newIndex);
  };

  // Removed comment submission handler as Q&A section is no longer needed

  const toggleContactVisibility = (type: 'phone' | 'email') => {
    setShowFullContact((prev) => ({ ...prev, [type]: !prev[type] }));
  };

  const handleDownloadImage = (imageUrl: string) => {
    if (!isClient) return;

    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = imageUrl.split('/').pop() || 'image.jpg';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const openImageModal = () => {
    setShowZoomedImage(true);
    if (document.body) document.body.style.overflow = 'hidden';
  };

  const closeImageModal = () => {
    setShowZoomedImage(false);
    if (document.body) document.body.style.overflow = '';
  };

  return (
    <AppLayout>
      <div className="min-h-screen bg-white/10 dark:bg-background">
        {/* Image Modal - Portal Implementation */}
        {showZoomedImage &&
          isClient &&
          createPortal(
            <AnimatePresence>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                ref={modalRef}
                className="fixed inset-0 z-[9999] flex items-center justify-center bg-black p-4 backdrop-blur-sm"
                onClick={closeImageModal}
              >
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.9, opacity: 0 }}
                  transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                  className="relative max-h-[90vh] max-w-[90vw] overflow-hidden rounded-xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <img
                    src={product.images[activeImageIndex]}
                    alt={`${product.title} - Zoomed View`}
                    className="max-h-[90vh] max-w-[90vw] object-contain"
                  />
                  
                  {/* Navigation in modal */}
                  <div className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 items-center justify-between px-4">
                    <motion.button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCarouselNavigation('prev');
                      }}
                      className="rounded-full bg-white/10 p-3 backdrop-blur-md transition-all"
                    >
                      <ChevronLeftIcon className="h-6 w-6 text-white" />
                    </motion.button>
                    <motion.button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCarouselNavigation('next');
                      }}
                      className="rounded-full bg-white/10 p-3 backdrop-blur-md transition-all"
                    >
                      <ChevronRightIcon className="h-6 w-6 text-white" />
                    </motion.button>
                  </div>
                  
                  {/* Controls */}
                  <div className="absolute inset-x-0 top-0 flex items-center justify-end p-4 space-x-2">
                    <motion.button
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      className="rounded-full bg-white/10 p-2 backdrop-blur-md transition-all hover:bg-white/20"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDownloadImage(product.images[activeImageIndex]);
                      }}
                    >
                      <ArrowDownTrayIcon className="h-5 w-5 text-white" />
                    </motion.button>
                    <motion.button
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      className="rounded-full bg-white/10 p-2 backdrop-blur-md transition-all hover:bg-white/20"
                      onClick={(e) => {
                        e.stopPropagation();
                        closeImageModal();
                      }}
                    >
                      <XMarkIcon className="h-5 w-5 text-white" />
                    </motion.button>
                  </div>
                  
                  {/* Image counter */}
                  <div className="absolute bottom-4 left-4 rounded-full bg-black/50 px-3 py-1 text-sm text-white backdrop-blur-sm">
                    {activeImageIndex + 1} / {product.images.length}
                  </div>
                </motion.div>
              </motion.div>
            </AnimatePresence>,
            document.body
          )}

        {/* Header */}
        <header className="sticky top-0 z-50 border-b border-black/10 bg-white/80 backdrop-blur-xl dark:border-white/10 dark:bg-background">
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
                className={`h-6 w-6 transition-colors ${
                  isFavorite ? 'fill-current text-red-500' : 'text-black dark:text-white'
                }`}
              />
            </button>
          </div>
        </header>

        <main className="container mx-auto px-4 py-8">
          {/* Full-width Gallery */}
          <div className="w-full mb-8">
            {/* Enhanced Image Gallery */}
            <div className="group relative overflow-hidden rounded-2xl bg-white dark:bg-background" style={{ isolation: 'isolate' }}>
                {/* Main Image Display */}
                <div
                  className="relative h-[600px] w-full overflow-hidden flex items-center justify-center"
                >
                  {product.images.length > 0 ? (
                    <AnimatePresence mode="wait">
                      <motion.img
                        key={`main-image-${activeImageIndex}`}
                        initial={{ opacity: 0, scale: 1.05 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.15 }}
                        src={product.images[activeImageIndex]}
                        alt={`${product.title} - View ${activeImageIndex + 1}`}
                        className="h-full w-full object-contain p-8 transition-all will-change-transform"
                        onError={(e) => {
                          e.currentTarget.src = '/headPhones.jpg';
                        }}
                      />
                    </AnimatePresence>
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-white">No images available</div>
                  )}
                  
                  {/* Image Controls */}
                  {product.images.length > 0 && (
                    <div className="absolute top-4 right-4 flex space-x-2">
                      <motion.button
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          openImageModal();
                        }}
                        className="rounded-full bg-white/10 p-2 backdrop-blur-md transition-all hover:bg-white/20"
                        aria-label="View fullscreen"
                      >
                        <ArrowsPointingOutIcon className="h-5 w-5 text-white" />
                      </motion.button>
                      <motion.button
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDownloadImage(product.images[activeImageIndex]);
                        }}
                        className="rounded-full bg-white/10 p-2 backdrop-blur-md transition-all hover:bg-white/20"
                        aria-label="Download image"
                      >
                        <ArrowDownTrayIcon className="h-5 w-5 text-white" />
                      </motion.button>
                    </div>
                  )}
                  
                  {/* Image counter */}
                  {product.images.length > 1 && (
                    <div className="absolute bottom-4 left-4 rounded-full bg-card px-3 py-1 text-sm text-white backdrop-blur-sm">
                      {activeImageIndex + 1} / {product.images.length}
                    </div>
                  )}
                </div>

                {/* Enhanced Navigation Arrows */}
                {product.images.length > 1 && (
                  <div className="absolute inset-y-0 left-0 right-0 flex items-center justify-between px-4 pointer-events-none">
                    <motion.button
                      onClick={() => handleCarouselNavigation('prev')}
                      className="rounded-full bg-white/10 p-3 backdrop-blur-md transition-all pointer-events-auto"
                      aria-label="Previous image"
                    >
                      <ChevronLeftIcon className="h-6 w-6 text-white" />
                    </motion.button>
                    <motion.button
                      onClick={() => handleCarouselNavigation('next')}
                      className="rounded-full bg-white/10 p-3 backdrop-blur-md transition-all pointer-events-auto"
                      aria-label="Next image"
                    >
                      <ChevronRightIcon className="h-6 w-6 text-white" />
                    </motion.button>
                  </div>
                )}

                {/* Enhanced Thumbnails Gallery */}
                {product.images.length > 1 && (
                  <div className="relative mt-4 pb-4 ">
                    {/* Thumbnails Scroll Controls */}
                    {product.images.length > 5 && (
                      <div className="absolute inset-y-0 left-0 right-0 flex items-center justify-between pointer-events-none">
                        <motion.button
                          onClick={() => handleGalleryScroll('left')}
                          className="ml-2 rounded-full bg-white/10 p-2 backdrop-blur-md transition-all pointer-events-auto"
                          aria-label="Scroll thumbnails left"
                        >
                          <ChevronLeftIcon className="h-4 w-4 text-white" />
                        </motion.button>
                        <motion.button
                          onClick={() => handleGalleryScroll('right')}
                          className="mr-2 rounded-full bg-white/10 p-2 backdrop-blur-md transition-all pointer-events-auto"
                          aria-label="Scroll thumbnails right"
                        >
                          <ChevronRightIcon className="h-4 w-4 text-white" />
                        </motion.button>
                      </div>
                    )}
                    
                    {/* Thumbnails Container */}
                    <div 
                      ref={thumbnailsRef}
                      className="flex items-center justify-center gap-2 overflow-x-auto px-4 py-2 scrollbar-thin scrollbar-thumb-white/20 scrollbar-track-transparent snap-x"
                      style={{ overscrollBehavior: 'contain' }}
                    >
                      {product.images.map((image: string, index: number) => (
                        <motion.button
                          key={index}
                          whileHover={{ y: -2 }}
                          whileTap={{ y: 1 }}
                          onClick={() => setActiveImageIndex(index)}
                          onMouseEnter={() => setHoverPreview(index)}
                          onMouseLeave={() => setHoverPreview(null)}
                          className={`relative h-20 w-20 flex-shrink-0 snap-start overflow-hidden rounded-lg transition-all ${
                            activeImageIndex === index
                              ? 'ring-2 ring-white ring-offset-1 ring-offset-black'
                              : 'ring-1 ring-white/30 opacity-70 hover:opacity-100'
                          }`}
                          aria-label={`Select image ${index + 1}`}
                        >
                          <img 
                            src={image} 
                            className="h-full w-full object-cover" 
                            alt={`Thumbnail ${index + 1}`} 
                          />
                          {hoverPreview === index && index !== activeImageIndex && (
                            <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                              <ArrowsPointingOutIcon className="h-6 w-6 text-white" />
                            </div>
                          )}
                        </motion.button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
            
            {/* Description and Seller Card side by side (65%/35%) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-8">
              {/* Description - Takes 65% on desktop */}
              <div className="lg:col-span-8 space-y-6 dark:bg-card p-6 lg:p-10 rounded-2xl border border-black/10 dark:border-white/10">
                <div className="border-b border-black/10 pb-6 dark:border-white/10">
                  <div className="justify-center mt-4 flex items-center gap-4">
                    <span className="mx-auto text-4xl font-semibold text-black dark:text-white">ETB {product.price}</span>
                    <span className="rounded-lg bg-black/10 px-3 py-1 text-sm dark:bg-white/10">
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
                          <div className="h-2 w-2 rounded-full bg-black/50 dark:bg-white" />
                          <span className="text-black dark:text-white">{feature}</span>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              </div>

              {/* Seller Card - Takes 35% on desktop */}
              <div className="lg:col-span-4 rounded-2xl border border-black/10 p-6 dark:border-white/10 dark:bg-card h-fit">
                <h2 className="mb-6 text-2xl font-semibold text-black dark:text-white">Seller</h2>
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <img
                      src={product.seller.avatar}
                      alt={product.seller.name}
                      className="h-16 w-16 rounded-full border-2 border-black/10 dark:border-white/10"
                    />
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
                      <button
                        onClick={() => toggleContactVisibility('phone')}
                        className="text-black dark:text-white"
                      >
                        {showFullContact.phone ? product.seller.phone : 'Show'}
                      </button>
                    </div>
                  </div>
                  <div className="rounded-lg border border-black/10 p-4 dark:border-white/10">
                    <div className="flex items-center justify-between">
                      <span className="text-black/80 dark:text-white/80">Email</span>
                      <button
                        onClick={() => toggleContactVisibility('email')}
                        className="text-black dark:text-white"
                      >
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
          </div>
        </main>
      </div>
    </AppLayout>
  );
};

export default ProductDetails;
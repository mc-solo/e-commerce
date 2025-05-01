import { useState } from 'react';
import { StarIcon, HeartIcon, ChatBubbleLeftIcon, MapPinIcon } from '@heroicons/react/24/solid';
import { HeartIcon as HeartOutlineIcon, StarIcon as StarOutlineIcon } from '@heroicons/react/24/outline';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Navigation, Thumbs, FreeMode } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/thumbs';

export default function ProductDetails({ product }: { product: Product }) {
  const [isLiked, setIsLiked] = useState(false);
  const [thumbsSwiper, setThumbsSwiper] = useState<any>(null);

  // Calculate star rating
  const renderRating = (rating: number) => {
    return [...Array(5)].map((_, i) => (
      i < rating ? (
        <StarIcon key={i} className="w-5 h-5 text-yellow-400" />
      ) : (
        <StarOutlineIcon key={i} className="w-5 h-5 text-gray-400 dark:text-gray-600" />
      )
    ));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8 dark:bg-gray-900 min-h-screen">
      <div className="flex flex-col md:flex-row gap-8">
        {/* Image Gallery */}
        <div className="md:w-1/2">
          <div className="relative group">
            <button
              onClick={() => setIsLiked(!isLiked)}
              className="absolute top-2 right-2 z-10 p-2 bg-white/80 dark:bg-gray-800/80 rounded-full backdrop-blur"
            >
              {isLiked ? (
                <HeartIcon className="w-6 h-6 text-red-500" />
              ) : (
                <HeartOutlineIcon className="w-6 h-6 text-gray-600 dark:text-gray-300" />
              )}
            </button>
            
            <Swiper
              spaceBetween={10}
              navigation={true}
              thumbs={{ swiper: thumbsSwiper }}
              modules={[Navigation, Thumbs, FreeMode]}
              className="mb-4 rounded-xl shadow-lg"
            >
              {product.images.map((img, i) => (
                <SwiperSlide key={i}>
                  <img
                    src={img}
                    alt={`Product view ${i + 1}`}
                    className="w-full h-96 object-cover rounded-xl"
                  />
                </SwiperSlide>
              ))}
            </Swiper>

            {/* Thumbnails */}
            <Swiper
              onSwiper={setThumbsSwiper}
              spaceBetween={10}
              slidesPerView={4}
              freeMode={true}
              watchSlidesProgress={true}
              modules={[FreeMode, Navigation, Thumbs]}
              className="mt-2"
            >
              {product.images.map((img, i) => (
                <SwiperSlide key={i}>
                  <img
                    src={img}
                    alt={`Thumbnail ${i + 1}`}
                    className="w-24 h-24 object-cover rounded-lg cursor-pointer border-2 border-transparent hover:border-blue-500"
                  />
                </SwiperSlide>
              ))}
            </Swiper>
          </div>
        </div>

        {/* Product Details */}
        <div className="md:w-1/2 space-y-6 dark:text-white">
          <div>
            <h1 className="text-3xl font-bold mb-2">{product.title}</h1>
            <div className="flex items-center gap-2 mb-4">
              {renderRating(product.seller.rating)}
              <span className="text-gray-600 dark:text-gray-400">
                ({product.reviewsCount} reviews)
              </span>
            </div>
            <p className="text-4xl font-bold text-blue-600 dark:text-blue-400 mb-6">
              ${product.price.toLocaleString()}
            </p>
          </div>

          {/* Seller Info */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-12 h-12 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center">
                <span className="font-medium">{product.seller.name[0]}</span>
              </div>
              <div>
                <h3 className="font-semibold">{product.seller.name}</h3>
                <div className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
                  <MapPinIcon className="w-4 h-4" />
                  {product.location}
                </div>
              </div>
            </div>
            <button className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg flex items-center justify-center gap-2 transition-colors">
              <ChatBubbleLeftIcon className="w-5 h-5" />
              Contact Seller
            </button>
          </div>

          {/* Product Description */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm">
            <h2 className="text-xl font-semibold mb-4">Description</h2>
            <p className="text-gray-600 dark:text-gray-300 whitespace-pre-line">
              {product.description}
            </p>
          </div>

          {/* Specifications */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm">
            <h2 className="text-xl font-semibold mb-4">Details</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-gray-600 dark:text-gray-400">Condition</span>
                <p className="font-medium">{product.condition}</p>
              </div>
              <div>
                <span className="text-gray-600 dark:text-gray-400">Category</span>
                <p className="font-medium">{product.category}</p>
              </div>
              <div>
                <span className="text-gray-600 dark:text-gray-400">Brand</span>
                <p className="font-medium">{product.brand || 'N/A'}</p>
              </div>
              <div>
                <span className="text-gray-600 dark:text-gray-400">Posted</span>
                <p className="font-medium">{product.postedDate}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface Product {
  id: string;
  title: string;
  description: string;
  price: number;
  images: string[];
  condition: string;
  category: string;
  brand?: string;
  postedDate: string;
  location: string;
  reviewsCount: number;
  seller: {
    name: string;
    rating: number;
  };
}
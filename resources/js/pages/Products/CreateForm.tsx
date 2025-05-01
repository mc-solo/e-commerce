import { useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
type Category = 'electronics' | 'fashion' | 'automotive' | 'houses' | 'home_appliances' | 'services' | 'jobs' | 'books' | 'others';

const categories: Category[] = [
  'electronics',
  'fashion',
  'automotive',
  'houses',
  'home_appliances',
  'services',
  'jobs',
  'books',
  'others',
];

export default function ProductCreateForm() {
  const { data, setData, post, processing, errors } = useForm({
    title: '',
    category: '' as Category,
    brand: '',
    price: '',
    description: '',
    image: null as File | null,
    condition: 'used',
    location: '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    post(route('products.store'));
  };

  return (
    <div className="max-w-3xl mx-auto p-6 bg-white dark:bg-gray-800 rounded-lg shadow">
      <h2 className="text-2xl font-bold mb-6 text-gray-900 dark:text-white">Post Your Product</h2>
      
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Title */}
          <div className="col-span-2">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Product Title
              </label>
              <input
                value={data.title}
                onChange={(e) => setData('title', e.target.value)}
                className={`w-full px-3 py-2 border rounded-lg ${
                  errors.title ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
                } focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white`}
                required
              />
              {errors.title && (
                <p className="text-sm text-red-500">{errors.title}</p>
              )}
            </div>
          </div>

          {/* Category */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Category
            </label>
            <select
              value={data.category}
              onChange={(e) => setData('category', e.target.value as Category)}
              className={`w-full px-3 py-2 border rounded-lg ${
                errors.category ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
              } focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white`}
              required
            >
              <option value="">Select a category</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category.charAt(0).toUpperCase() + category.slice(1)}
                </option>
              ))}
            </select>
            {errors.category && (
              <p className="text-sm text-red-500">{errors.category}</p>
            )}
          </div>

          {/* Brand */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Brand
            </label>
            <input
              value={data.brand}
              onChange={(e) => setData('brand', e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg ${
                errors.brand ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
              } focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white`}
              required
            />
            {errors.brand && (
              <p className="text-sm text-red-500">{errors.brand}</p>
            )}
          </div>

          {/* Price */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Price ($)
            </label>
            <input
              type="number"
              value={data.price}
              onChange={(e) => setData('price', e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg ${
                errors.price ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
              } focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white`}
              required
            />
            {errors.price && (
              <p className="text-sm text-red-500">{errors.price}</p>
            )}
          </div>

          {/* Condition */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Condition
            </label>
            <select
              value={data.condition}
              onChange={(e) => setData('condition', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
            >
              <option value="new">New</option>
              <option value="used">Used</option>
              <option value="refurbished">Refurbished</option>
            </select>
          </div>

          {/* Location */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Location
            </label>
            <input
              value={data.location}
              onChange={(e) => setData('location', e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg ${
                errors.location ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
              } focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white`}
              required
            />
            {errors.location && (
              <p className="text-sm text-red-500">{errors.location}</p>
            )}
          </div>
        </div>

        {/* Description */}
        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            Description
          </label>
          <textarea
            value={data.description}
            onChange={(e) => setData('description', e.target.value)}
            rows={5}
            className={`w-full px-3 py-2 border rounded-lg ${
              errors.description ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
            } focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white`}
          />
          {errors.description && (
            <p className="text-sm text-red-500">{errors.description}</p>
          )}
        </div>

        {/* Image Upload */}
        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            Product Image
          </label>
          <div className="relative">
            <input
              type="file"
              onChange={(e) => setData('image', e.target.files?.[0] || null)}
              accept="image/*"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              id="fileInput"
              required
            />
            <div className="flex items-center justify-between px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg">
              <span className="text-gray-500 dark:text-gray-400 truncate">
                {data.image?.name || 'Choose a file...'}
              </span>
              <span className="px-4 py-2 bg-gray-100 dark:bg-gray-700 rounded-md text-sm text-gray-700 dark:text-gray-300">
                Browse
              </span>
            </div>
          </div>
          {errors.image && (
            <p className="text-sm text-red-500">{errors.image}</p>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={processing}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-blue-400 transition-colors"
          >
            {processing ? 'Posting...' : 'Post Product'}
          </button>
        </div>
      </form>
    </div>
  );
}
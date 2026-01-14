/**
 * Featured Businesses Component
 * 
 * Displays top-rated businesses with optimized images
 */

'use client'

import { OptimizedImage } from '@/components/OptimizedImage'

const featuredBusinesses = [
  {
    id: 1,
    name: 'Auto Parts Plus',
    location: 'Los Angeles, CA',
    rating: 4.8,
    reviews: 245,
    image: '/images/business-1.jpg',
    category: 'General Parts',
  },
  {
    id: 2,
    name: 'Engine Masters',
    location: 'Chicago, IL',
    rating: 4.9,
    reviews: 189,
    image: '/images/business-2.jpg',
    category: 'Engines',
  },
  {
    id: 3,
    name: 'Brake Specialists',
    location: 'Houston, TX',
    rating: 4.7,
    reviews: 312,
    image: '/images/business-3.jpg',
    category: 'Brakes',
  },
]

export function FeaturedBusinesses() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {featuredBusinesses.map(business => (
        <div
          key={business.id}
          className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow"
        >
          <OptimizedImage
            src={business.image}
            alt={business.name}
            width={400}
            height={250}
            className="w-full h-48 object-cover"
            sizes="(max-width: 768px) 100vw, 33vw"
          />
          <div className="p-4">
            <h3 className="text-lg font-semibold text-gray-900">
              {business.name}
            </h3>
            <p className="text-sm text-gray-600 mt-1">{business.location}</p>
            <div className="flex items-center mt-2">
              <div className="flex items-center text-yellow-500">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                </svg>
                <span className="ml-1 text-sm font-medium text-gray-900">
                  {business.rating}
                </span>
              </div>
              <span className="text-sm text-gray-600 ml-2">
                ({business.reviews} reviews)
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

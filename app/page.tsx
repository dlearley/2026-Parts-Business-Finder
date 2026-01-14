/**
 * Home page with lazy loading and code splitting
 */

import { Suspense } from 'react'
import dynamic from 'next/dynamic'
import { OptimizedImage, ImagePresets } from '@/components/OptimizedImage'
import { cn } from '@/lib/utils'

/**
 * Lazy load heavy components
 */
const SearchBar = dynamic(() => import('@/components/SearchBar'), {
  loading: () => <SearchBarSkeleton />,
  ssr: true,
})

const FeaturedBusinesses = dynamic(
  () => import('@/components/FeaturedBusinesses'),
  {
    loading: () => <FeaturedBusinessesSkeleton />,
    ssr: true,
  }
)

const CategoriesGrid = dynamic(() => import('@/components/CategoriesGrid'), {
  loading: () => <CategoriesGridSkeleton />,
  ssr: true,
})

const Testimonials = dynamic(() => import('@/components/Testimonials'), {
  loading: () => <TestimonialsSkeleton />,
  ssr: false, // Client-side render for testimonials
})

/**
 * Loading skeletons
 */
function SearchBarSkeleton() {
  return (
    <div className="h-16 bg-gray-200 rounded-lg animate-pulse max-w-2xl mx-auto" />
  )
}

function FeaturedBusinessesSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-80 bg-gray-200 rounded-lg animate-pulse" />
      ))}
    </div>
  )
}

function CategoriesGridSkeleton() {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
        <div key={i} className="h-32 bg-gray-200 rounded-lg animate-pulse" />
      ))}
    </div>
  )
}

function TestimonialsSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {[1, 2].map((i) => (
        <div key={i} className="h-48 bg-gray-200 rounded-lg animate-pulse" />
      ))}
    </div>
  )
}

export default function HomePage() {
  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative bg-gradient-to-b from-blue-50 to-white py-20 md:py-32">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-4xl md:text-6xl font-bold text-gray-900 mb-6 text-balance">
              Find Quality Auto Parts Businesses Near You
            </h1>
            <p className="text-xl text-gray-600 mb-8 text-balance">
              Discover trusted automotive parts suppliers, manufacturers, and
              distributors in your area.
            </p>
            
            {/* Lazy loaded search bar */}
            <Suspense fallback={<SearchBarSkeleton />}>
              <SearchBar />
            </Suspense>
          </div>
        </div>
      </section>

      {/* Categories Section - Lazy loaded */}
      <section className="py-16 bg-white">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-gray-900 mb-8 text-center">
            Browse by Category
          </h2>
          <Suspense fallback={<CategoriesGridSkeleton />}>
            <CategoriesGrid />
          </Suspense>
        </div>
      </section>

      {/* Featured Businesses - Lazy loaded */}
      <section className="py-16 bg-gray-50">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-gray-900 mb-8 text-center">
            Featured Businesses
          </h2>
          <Suspense fallback={<FeaturedBusinessesSkeleton />}>
            <FeaturedBusinesses />
          </Suspense>
        </div>
      </section>

      {/* Testimonials - Lazy loaded on client */}
      <section className="py-16 bg-white">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-gray-900 mb-8 text-center">
            What Our Users Say
          </h2>
          <Suspense fallback={<TestimonialsSkeleton />}>
            <Testimonials />
          </Suspense>
        </div>
      </section>
    </div>
  )
}

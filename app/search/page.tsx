/**
 * Search Page
 * 
 * Results page with lazy loading components
 */

import { Suspense } from 'react'
import dynamic from 'next/dynamic'

/**
 * Lazy load components
 */
const SearchFilters = dynamic(
  () => import('@/components/SearchFilters'),
  {
    loading: () => <SearchFiltersSkeleton />,
    ssr: true,
  }
)

const SearchResults = dynamic(
  () => import('@/components/SearchResults'),
  {
    loading: () => <SearchResultsSkeleton />,
    ssr: false, // Client-side render results
  }
)

/**
 * Loading skeletons
 */
function SearchFiltersSkeleton() {
  return (
    <div className="h-64 bg-gray-200 rounded-lg animate-pulse" />
  )
}

function SearchResultsSkeleton() {
  return (
    <div className="space-y-4">
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="h-40 bg-gray-200 rounded-lg animate-pulse" />
      ))}
    </div>
  )
}

export default function SearchPage({
  searchParams,
}: {
  searchParams: { q?: string; location?: string; category?: string }
}) {
  const query = searchParams.q || ''

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            {query ? `Results for "${query}"` : 'Search Businesses'}
          </h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Filters sidebar */}
          <div className="lg:col-span-1">
            <Suspense fallback={<SearchFiltersSkeleton />}>
              <SearchFilters />
            </Suspense>
          </div>

          {/* Results */}
          <div className="lg:col-span-3">
            <Suspense fallback={<SearchResultsSkeleton />}>
              <SearchResults />
            </Suspense>
          </div>
        </div>
      </div>
    </div>
  )
}

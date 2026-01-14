/**
 * Search Results Component
 * 
 * Displays search results with pagination
 */

'use client'

import { useState, useEffect } from 'react'
import { OptimizedImage } from '@/components/OptimizedImage'

interface Business {
  id: number
  name: string
  description: string
  rating: string
  reviews: number
  category: string
  location: string
  phone: string
  website: string
}

interface SearchResult {
  results: Business[]
  pagination: {
    page: number
    perPage: number
    total: number
    totalPages: number
  }
  query: string
  filters: {
    location?: string
    category?: string
  }
}

export function SearchResults() {
  const [results, setResults] = useState<SearchResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchResults()
  }, [])

  async function fetchResults() {
    try {
      setLoading(true)
      const response = await fetch('/api/search?q=auto+parts')
      const data = await response.json()
      setResults(data)
    } catch (err) {
      setError('Failed to load results')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return <SearchResultsLoading />
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <p className="text-red-800">{error}</p>
        <button
          onClick={fetchResults}
          className="mt-2 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
        >
          Retry
        </button>
      </div>
    )
  }

  if (!results || results.results.length === 0) {
    return (
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-8 text-center">
        <p className="text-gray-600">No results found</p>
        <p className="text-sm text-gray-500 mt-2">
          Try adjusting your search or filters
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-600">
          Showing {results.results.length} of {results.pagination.total} results
        </p>
      </div>

      {results.results.map((business) => (
        <BusinessCard key={business.id} business={business} />
      ))}

      {/* Pagination */}
      <Pagination
        currentPage={results.pagination.page}
        totalPages={results.pagination.totalPages}
      />
    </div>
  )
}

function BusinessCard({ business }: { business: Business }) {
  return (
    <div className="bg-white rounded-lg shadow hover:shadow-md transition-shadow p-6">
      <div className="flex gap-4">
        <OptimizedImage
          src={`/images/business-${business.id}.jpg`}
          alt={business.name}
          width={200}
          height={150}
          className="w-48 h-36 object-cover rounded flex-shrink-0"
        />
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-gray-900">
            {business.name}
          </h3>
          <div className="flex items-center mt-1">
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
          <p className="text-sm text-gray-600 mt-1">{business.location}</p>
          <p className="text-sm text-gray-500 mt-2">{business.description}</p>
          <div className="flex items-center gap-4 mt-3 text-sm">
            <span className="text-gray-600">{business.category}</span>
            <a
              href={`tel:${business.phone}`}
              className="text-blue-600 hover:text-blue-700"
            >
              {business.phone}
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}

function Pagination({
  currentPage,
  totalPages,
}: {
  currentPage: number
  totalPages: number
}) {
  const pages = []
  const maxVisible = 5

  let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2))
  let endPage = Math.min(totalPages, startPage + maxVisible - 1)

  if (endPage - startPage + 1 < maxVisible) {
    startPage = Math.max(1, endPage - maxVisible + 1)
  }

  for (let i = startPage; i <= endPage; i++) {
    pages.push(i)
  }

  return (
    <div className="flex items-center justify-center gap-2 mt-6">
      <button
        disabled={currentPage === 1}
        className="px-3 py-1 border border-gray-300 rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
      >
        Previous
      </button>

      {startPage > 1 && (
        <>
          <button className="px-3 py-1 border border-gray-300 rounded hover:bg-gray-50">
            1
          </button>
          {startPage > 2 && <span className="px-2">...</span>}
        </>
      )}

      {pages.map((page) => (
        <button
          key={page}
          className={`px-3 py-1 border rounded ${
            page === currentPage
              ? 'bg-blue-600 text-white border-blue-600'
              : 'border-gray-300 hover:bg-gray-50'
          }`}
        >
          {page}
        </button>
      ))}

      {endPage < totalPages && (
        <>
          {endPage < totalPages - 1 && <span className="px-2">...</span>}
          <button className="px-3 py-1 border border-gray-300 rounded hover:bg-gray-50">
            {totalPages}
          </button>
        </>
      )}

      <button
        disabled={currentPage === totalPages}
        className="px-3 py-1 border border-gray-300 rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
      >
        Next
      </button>
    </div>
  )
}

function SearchResultsLoading() {
  return (
    <div className="space-y-4">
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="h-40 bg-gray-200 rounded-lg animate-pulse" />
      ))}
    </div>
  )
}

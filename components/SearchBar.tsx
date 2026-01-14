/**
 * Search Bar Component
 * 
 * Optimized with debouncing and minimal re-renders
 */

'use client'

import { useState, useCallback } from 'react'
import { debounce } from '@/lib/utils'

export function SearchBar() {
  const [query, setQuery] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  // Debounce search to avoid excessive API calls
  const debouncedSearch = useCallback(
    debounce(async (searchQuery: string) => {
      if (searchQuery.length < 2) return

      setIsLoading(true)
      try {
        // Search implementation would go here
        await new Promise(resolve => setTimeout(resolve, 300))
      } finally {
        setIsLoading(false)
      }
    }, 300),
    []
  )

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setQuery(value)
    debouncedSearch(value)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    // Navigate to search page
    if (query.length >= 2) {
      window.location.href = `/search?q=${encodeURIComponent(query)}`
    }
  }

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-2xl mx-auto">
      <div className="relative">
        <input
          type="search"
          placeholder="Search for parts businesses..."
          value={query}
          onChange={handleSearch}
          className="w-full px-6 py-4 text-lg border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          aria-label="Search"
        />
        <button
          type="submit"
          disabled={isLoading || query.length < 2}
          className="absolute right-2 top-1/2 -translate-y-1/2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isLoading ? 'Searching...' : 'Search'}
        </button>
      </div>
    </form>
  )
}

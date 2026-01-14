/**
 * Search Filters Component
 * 
 * Sidebar filters with debounced updates
 */

'use client'

import { useState } from 'react'

const categories = [
  'All Categories',
  'Engines',
  'Brakes',
  'Transmission',
  'Suspension',
  'Electrical',
  'Body Parts',
  'Wheels & Tires',
  'Performance',
]

const locations = [
  'All Locations',
  'Los Angeles, CA',
  'Chicago, IL',
  'Houston, TX',
  'New York, NY',
  'Miami, FL',
  'Seattle, WA',
]

export function SearchFilters() {
  const [selectedCategory, setSelectedCategory] = useState('All Categories')
  const [selectedLocation, setSelectedLocation] = useState('All Locations')
  const [rating, setRating] = useState(0)

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">Filters</h2>

      {/* Category Filter */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Category
        </label>
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Location Filter */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Location
        </label>
        <select
          value={selectedLocation}
          onChange={(e) => setSelectedLocation(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {locations.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>
      </div>

      {/* Rating Filter */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Minimum Rating
        </label>
        <div className="flex space-x-2">
          {[0, 4, 4.5].map((r) => (
            <button
              key={r}
              onClick={() => setRating(r)}
              className={`px-3 py-1 rounded ${
                rating === r
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              {r === 0 ? 'All' : `${r}+`}
            </button>
          ))}
        </div>
      </div>

      {/* Apply Filters Button */}
      <button className="w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors">
        Apply Filters
      </button>

      {/* Clear Filters */}
      <button
        onClick={() => {
          setSelectedCategory('All Categories')
          setSelectedLocation('All Locations')
          setRating(0)
        }}
        className="w-full px-4 py-2 mt-2 text-blue-600 hover:text-blue-700 transition-colors"
      >
        Clear Filters
      </button>
    </div>
  )
}

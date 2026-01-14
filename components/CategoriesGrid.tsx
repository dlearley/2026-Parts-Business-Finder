/**
 * Categories Grid Component
 * 
 * Displays business categories with optimized navigation
 */

'use client'

import Link from 'next/link'

const categories = [
  { name: 'Engines', slug: 'engines', icon: '🔧', count: 1250 },
  { name: 'Brakes', slug: 'brakes', icon: '🛑', count: 890 },
  { name: 'Transmission', slug: 'transmission', icon: '⚙️', count: 650 },
  { name: 'Suspension', slug: 'suspension', icon: '🚗', count: 720 },
  { name: 'Electrical', slug: 'electrical', icon: '⚡', count: 540 },
  { name: 'Body Parts', slug: 'body', icon: '🚙', count: 980 },
  { name: 'Wheels & Tires', slug: 'wheels', icon: '🔘', count: 620 },
  { name: 'Performance', slug: 'performance', icon: '🏁', count: 430 },
]

export function CategoriesGrid() {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {categories.map(category => (
        <Link
          key={category.slug}
          href={`/category/${category.slug}`}
          className="group bg-white border border-gray-200 rounded-lg p-6 text-center hover:border-blue-500 hover:shadow-md transition-all"
        >
          <div className="text-4xl mb-3">{category.icon}</div>
          <h3 className="font-semibold text-gray-900 group-hover:text-blue-600 transition-colors">
            {category.name}
          </h3>
          <p className="text-sm text-gray-600 mt-1">
            {category.count} businesses
          </p>
        </Link>
      ))}
    </div>
  )
}

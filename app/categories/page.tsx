/**
 * Categories Page
 * 
 * Browse all business categories
 */

export const metadata = {
  title: 'Categories - 2026 Parts Business Finder',
  description: 'Browse automotive parts business categories',
}

const categories = [
  {
    name: 'Engines',
    slug: 'engines',
    icon: '🔧',
    description: 'New, rebuilt, and used engines',
    count: 1250,
  },
  {
    name: 'Brakes',
    slug: 'brakes',
    icon: '🛑',
    description: 'Brake pads, rotors, and complete systems',
    count: 890,
  },
  {
    name: 'Transmission',
    slug: 'transmission',
    icon: '⚙️',
    description: 'Manual and automatic transmissions',
    count: 650,
  },
  {
    name: 'Suspension',
    slug: 'suspension',
    icon: '🚗',
    description: 'Shocks, struts, and suspension components',
    count: 720,
  },
  {
    name: 'Electrical',
    slug: 'electrical',
    icon: '⚡',
    description: 'Electrical systems, batteries, and wiring',
    count: 540,
  },
  {
    name: 'Body Parts',
    slug: 'body',
    icon: '🚙',
    description: 'Body panels, bumpers, and trim',
    count: 980,
  },
  {
    name: 'Wheels & Tires',
    slug: 'wheels',
    icon: '🔘',
    description: 'Wheels, tires, and wheel accessories',
    count: 620,
  },
  {
    name: 'Performance',
    slug: 'performance',
    icon: '🏁',
    description: 'Performance parts and accessories',
    count: 430,
  },
  {
    name: 'Exhaust',
    slug: 'exhaust',
    icon: '💨',
    description: 'Exhaust systems and mufflers',
    count: 380,
  },
  {
    name: 'Cooling & Heating',
    slug: 'cooling',
    icon: '❄️',
    description: 'Radiators, heaters, and cooling components',
    count: 410,
  },
  {
    name: 'Fuel System',
    slug: 'fuel',
    icon: '⛽',
    description: 'Fuel pumps, filters, and injection systems',
    count: 320,
  },
  {
    name: 'Steering',
    slug: 'steering',
    icon: '🎯',
    description: 'Power steering and steering components',
    count: 290,
  },
]

export default function CategoriesPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-12">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Browse by Category
          </h1>
          <p className="text-xl text-gray-600">
            Find the right parts business for your needs
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.map(category => (
            <CategoryCard key={category.slug} category={category} />
          ))}
        </div>
      </div>
    </div>
  )
}

function CategoryCard({ category }: { category: typeof categories[0] }) {
  return (
    <a
      href={`/category/${category.slug}`}
      className="group bg-white border border-gray-200 rounded-lg p-6 hover:border-blue-500 hover:shadow-lg transition-all block"
    >
      <div className="flex items-start justify-between mb-4">
        <div className="text-5xl">{category.icon}</div>
        <span className="text-sm text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
          {category.count} businesses
        </span>
      </div>
      <h3 className="text-xl font-semibold text-gray-900 mb-2 group-hover:text-blue-600 transition-colors">
        {category.name}
      </h3>
      <p className="text-gray-600">{category.description}</p>
    </a>
  )
}

/**
 * About Page
 * 
 * Static page about the application
 */

export const metadata = {
  title: 'About - 2026 Parts Business Finder',
  description: 'Learn about the 2026 Parts Business Finder platform',
}

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-4xl font-bold text-gray-900 mb-6">
            About 2026 Parts Business Finder
          </h1>

          <div className="prose prose-lg max-w-none">
            <p className="text-gray-600 mb-6">
              2026 Parts Business Finder is your comprehensive directory for finding
              trusted automotive parts suppliers, manufacturers, and distributors
              across the United States.
            </p>

            <h2 className="text-2xl font-bold text-gray-900 mt-8 mb-4">
              Our Mission
            </h2>
            <p className="text-gray-600 mb-6">
              We connect automotive professionals and enthusiasts with reliable
              parts businesses, making it easier to find quality parts at
              competitive prices.
            </p>

            <h2 className="text-2xl font-bold text-gray-900 mt-8 mb-4">
              What We Offer
            </h2>
            <ul className="list-disc list-inside text-gray-600 mb-6 space-y-2">
              <li>Comprehensive business directory</li>
              <li>Verified business profiles</li>
              <li>Customer reviews and ratings</li>
              <li>Advanced search and filtering</li>
              <li>Category browsing</li>
              <li>Location-based results</li>
            </ul>

            <h2 className="text-2xl font-bold text-gray-900 mt-8 mb-4">
              Technology & Performance
            </h2>
            <p className="text-gray-600 mb-6">
              Our platform is built with cutting-edge technology to ensure fast
              load times and excellent user experience:
            </p>
            <ul className="list-disc list-inside text-gray-600 mb-6 space-y-2">
              <li>Next.js 14 for optimal performance</li>
              <li>Multi-layer caching strategy</li>
              <li>Optimized images with automatic WebP/AVIF</li>
              <li>Code splitting and lazy loading</li>
              <li>Real-time performance monitoring</li>
              <li>Global CDN distribution</li>
            </ul>

            <h2 className="text-2xl font-bold text-gray-900 mt-8 mb-4">
              Contact Us
            </h2>
            <p className="text-gray-600">
              Have questions or feedback? Reach out to us at{' '}
              <a href="mailto:support@example.com" className="text-blue-600 hover:text-blue-700">
                support@example.com
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

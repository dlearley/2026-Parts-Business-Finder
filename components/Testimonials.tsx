/**
 * Testimonials Component
 * 
 * User testimonials section - loaded lazily
 */

'use client'

const testimonials = [
  {
    id: 1,
    name: 'John Smith',
    location: 'New York, NY',
    rating: 5,
    text: 'Found exactly what I needed for my restoration project. Great prices and fast shipping!',
  },
  {
    id: 2,
    name: 'Sarah Johnson',
    location: 'Miami, FL',
    rating: 5,
    text: 'This directory saved me hours of searching. The businesses listed are trustworthy and reliable.',
  },
]

export function Testimonials() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {testimonials.map(testimonial => (
        <div key={testimonial.id} className="bg-gray-50 rounded-lg p-6">
          <div className="flex items-center mb-4">
            <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-lg">
              {testimonial.name.charAt(0)}
            </div>
            <div className="ml-3">
              <h4 className="font-semibold text-gray-900">{testimonial.name}</h4>
              <p className="text-sm text-gray-600">{testimonial.location}</p>
            </div>
          </div>
          <div className="flex text-yellow-500 mb-3">
            {[...Array(testimonial.rating)].map((_, i) => (
              <svg key={i} className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
              </svg>
            ))}
          </div>
          <p className="text-gray-700 italic">&ldquo;{testimonial.text}&rdquo;</p>
        </div>
      ))}
    </div>
  )
}

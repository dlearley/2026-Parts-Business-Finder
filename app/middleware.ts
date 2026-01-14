/**
 * Middleware for caching headers and optimizations
 */

import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { addCacheHeaders, getCacheConfigByExtension } from '@/lib/caching/http-headers'

/**
 * Middleware to add caching headers based on content type
 */
export function middleware(request: NextRequest) {
  const response = NextResponse.next()
  const url = request.nextUrl
  const pathname = url.pathname

  // Add security headers
  response.headers.set('X-DNS-Prefetch-Control', 'on')
  response.headers.set('X-Frame-Options', 'SAMEORIGIN')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('Referrer-Policy', 'origin-when-cross-origin')
  response.headers.set(
    'Strict-Transport-Security',
    'max-age=31536000; includeSubDomains'
  )

  // Add caching headers for static assets
  const extension = pathname.split('.').pop()
  if (extension) {
    const config = getCacheConfigByExtension(extension)
    if (config) {
      addCacheHeaders('static', response.headers)
    }
  }

  // Add cache headers for API routes based on route
  if (pathname.startsWith('/api/')) {
    const route = pathname.replace('/api/', '').split('/')[0]
    
    if (route === 'search') {
      addCacheHeaders('api-search', response.headers)
    } else if (route === 'business') {
      addCacheHeaders('api-business', response.headers)
    } else if (route === 'category') {
      addCacheHeaders('api-category', response.headers)
    } else if (route === 'user') {
      addCacheHeaders('api-user', response.headers)
    }
  }

  return response
}

/**
 * Configure which paths the middleware should run on
 */
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!_next/static|_next/image|favicon.ico|public).*)',
  ],
}

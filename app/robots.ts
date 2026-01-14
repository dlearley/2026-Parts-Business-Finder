/**
 * Robots configuration for SEO
 * 
 * Controls which pages search engines can crawl
 */

import { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
  
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin/', '/api/cache/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}

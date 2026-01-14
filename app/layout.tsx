/**
 * Root layout with performance optimizations
 */

import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { initWebVitalsTracking } from '@/lib/performance/web-vitals'
import { Navigation } from '@/components/Navigation'
import { Footer } from '@/components/Footer'

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
})

export const metadata: Metadata = {
  title: '2026 Parts Business Finder',
  description: 'Find automotive parts businesses near you',
  viewport: {
    width: 'device-width',
    initialScale: 1,
    maximumScale: 5,
  },
  robots: {
    index: true,
    follow: true,
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={inter.variable}>
      <head>
        {/* Preconnect to external origins */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        
        {/* DNS prefetch for likely navigations */}
        <link rel="dns-prefetch" href="https://api.example.com" />
      </head>
      <body className="antialiased flex flex-col min-h-screen">
        <Navigation />
        <main className="flex-1">{children}</main>
        <Footer />
        
        {/* Initialize web vitals tracking in production */}
        {process.env.NODE_ENV === 'production' && (
          <WebVitalsInitializer />
        )}
      </body>
    </html>
  )
}

/**
 * Client component to initialize web vitals tracking
 */
function WebVitalsInitializer() {
  if (typeof window !== 'undefined') {
    initWebVitalsTracking()
  }
  return null
}

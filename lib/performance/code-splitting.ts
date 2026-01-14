/**
 * Code Splitting and Lazy Loading Configuration
 * 
 * This module provides utilities for implementing code splitting,
 * lazy loading, and dynamic imports to optimize bundle size.
 */

import { lazy } from 'react'

/**
 * Dynamic import wrapper with loading state
 */
export const dynamicImport = <T,>(
  importFn: () => Promise<{ default: T }>,
  fallback?: React.ComponentType
) => {
  return lazy(importFn)
}

/**
 * Route-based code splitting configuration
 * Maps routes to their lazy-loaded components
 */
export const routeComponents = {
  // Main pages
  home: () => import('@/app/page'),
  search: () => import('@/app/search/page'),
  business: (id: string) => import(`@/app/business/${id}/page`),
  category: (slug: string) => import(`@/app/category/${slug}/page`),
  
  // Admin pages
  adminDashboard: () => import('@/app/admin/dashboard/page'),
  adminPerformance: () => import('@/app/admin/performance/page'),
  adminCache: () => import('@/app/admin/cache/page'),
  
  // Auth pages
  login: () => import('@/app/auth/login/page'),
  register: () => import('@/app/auth/register/page'),
}

/**
 * Heavy libraries to load dynamically
 */
export const dynamicLibraries = {
  // Charts and visualizations
  chart: () => import('react-chartjs-2').then(mod => ({ default: mod.Chart })),
  
  // Maps
  map: () => import('@/components/Map'),
  
  // Rich text editors
  editor: () => import('@/components/RichTextEditor'),
  
  // File uploaders
  uploader: () => import('@/components/FileUploader'),
}

/**
 * Prefetch strategy for likely navigation
 * Based on user behavior patterns
 */
export const prefetchStrategies = {
  /**
   * Prefetch on hover - for main navigation links
   */
  onHover: 'intent' as const,
  
  /**
   * Prefetch on mount - for critical pages
   */
  onMount: 'preload' as const,
  
  /**
   * Prefetch on view - for visible links
   */
  onView: 'render' as const,
}

/**
 * Bundle analysis utilities
 */
export const bundleAnalysis = {
  /**
   * Target bundle sizes (gzipped)
   */
  targets: {
    initial: 150 * 1024, // 150KB
    vendor: 100 * 1024,  // 100KB
    page: 50 * 1024,     // 50KB
  },
  
  /**
   * Check if bundle size exceeds target
   */
  exceedsTarget(size: number, type: keyof typeof bundleAnalysis.targets): boolean {
    return size > bundleAnalysis.targets[type]
  },
}

/**
 * Component lazy loading with error boundary
 */
export function createLazyComponent<T extends React.ComponentType<any>>(
  importFn: () => Promise<{ default: T }>,
  fallback?: React.ComponentType
) {
  return lazy(() =>
    importFn().catch((error) => {
      console.error('Failed to load component:', error)
      // Return a fallback component in case of error
      return import('@/components/ErrorFallback').then(mod => ({
        default: mod.default as any,
      }))
    })
  )
}

/**
 * Split vendor chunk configuration
 * Separates third-party libraries from application code
 */
export const vendorChunks = {
  react: ['react', 'react-dom'],
  next: ['next'],
  ui: ['lucide-react'],
  utils: ['clsx', 'tailwind-merge'],
}

/**
 * Error Fallback Component
 * 
 * Displayed when a lazy-loaded component fails to load
 */

'use client'

import { ReactNode } from 'react'

interface ErrorFallbackProps {
  children?: ReactNode
}

export default function ErrorFallback({ children }: ErrorFallbackProps) {
  return (
    <div className="flex items-center justify-center p-8 bg-red-50 border border-red-200 rounded-lg">
      <div className="text-center">
        <svg
          className="w-12 h-12 text-red-500 mx-auto mb-3"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
          />
        </svg>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">
          Failed to load component
        </h3>
        <p className="text-sm text-gray-600">
          {children || 'Please refresh the page to try again.'}
        </p>
      </div>
    </div>
  )
}

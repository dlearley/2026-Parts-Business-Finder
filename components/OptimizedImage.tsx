/**
 * Optimized Image Component
 * 
 * Wrapper around Next.js Image component with automatic optimization,
 * lazy loading, placeholder blur, and responsive sizing.
 */

'use client'

import Image from 'next/image'
import { useState } from 'react'
import { cn } from '@/lib/utils'

interface OptimizedImageProps {
  src: string
  alt: string
  width?: number
  height?: number
  priority?: boolean
  fill?: boolean
  className?: string
  sizes?: string
  quality?: number
  placeholder?: 'blur' | 'empty'
  blurDataURL?: string
}

/**
 * Responsive image sizes configuration
 */
const imageSizes = {
  default: '100vw',
  hero: '(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw',
  thumbnail: '(max-width: 640px) 100vw, 150px',
  profile: '(max-width: 640px) 100vw, 300px',
  gallery: '(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw',
}

/**
 * Generate blur placeholder
 */
function generateBlurDataURL(width: number = 100, height: number = 100): string {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  
  if (ctx) {
    ctx.fillStyle = '#f3f4f6'
    ctx.fillRect(0, 0, width, height)
  }
  
  return canvas.toDataURL('image/jpeg', 0.1)
}

export function OptimizedImage({
  src,
  alt,
  width,
  height,
  priority = false,
  fill = false,
  className,
  sizes = '100vw',
  quality = 85,
  placeholder = 'blur',
  blurDataURL,
}: OptimizedImageProps) {
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(false)

  const handleLoad = () => {
    setIsLoading(false)
  }

  const handleError = () => {
    setIsLoading(false)
    setError(true)
  }

  // Generate blur data URL if not provided
  const blurData = blurDataURL || (!fill ? generateBlurDataURL(width || 100, height || 100) : undefined)

  return (
    <div className={cn('relative overflow-hidden', className)}>
      {isLoading && (
        <div
          className={cn(
            'absolute inset-0 bg-gray-200 animate-pulse',
            fill ? 'w-full h-full' : ''
          )}
          aria-hidden="true"
        />
      )}

      {error ? (
        <div
          className={cn(
            'flex items-center justify-center bg-gray-100 text-gray-400',
            fill ? 'w-full h-full' : ''
          )}
        >
          <svg
            className="w-12 h-12"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
        </div>
      ) : (
        <Image
          src={src}
          alt={alt}
          width={width}
          height={height}
          fill={fill}
          priority={priority}
          sizes={sizes}
          quality={quality}
          placeholder={placeholder}
          blurDataURL={blurData}
          onLoad={handleLoad}
          onError={handleError}
          className={cn(
            'transition-opacity duration-300',
            isLoading ? 'opacity-0' : 'opacity-100',
            fill ? 'w-full h-full object-cover' : ''
          )}
        />
      )}
    </div>
  )
}

/**
 * Preset image configurations
 */
export const ImagePresets = {
  /**
   * Hero image for landing pages
   */
  Hero: (props: Omit<OptimizedImageProps, 'priority' | 'sizes' | 'quality'>) => (
    <OptimizedImage
      {...props}
      priority={true}
      sizes={imageSizes.hero}
      quality={90}
    />
  ),

  /**
   * Profile or avatar image
   */
  Profile: (props: Omit<OptimizedImageProps, 'priority' | 'sizes'>) => (
    <OptimizedImage
      {...props}
      priority={false}
      sizes={imageSizes.profile}
      width={300}
      height={300}
      className="rounded-full"
    />
  ),

  /**
   * Thumbnail image
   */
  Thumbnail: (props: Omit<OptimizedImageProps, 'priority' | 'sizes'>) => (
    <OptimizedImage
      {...props}
      priority={false}
      sizes={imageSizes.thumbnail}
      width={150}
      height={150}
    />
  ),

  /**
   * Gallery image
   */
  Gallery: (props: Omit<OptimizedImageProps, 'priority' | 'sizes'>) => (
    <OptimizedImage
      {...props}
      priority={false}
      sizes={imageSizes.gallery}
    />
  ),

  /**
   * Logo image
   */
  Logo: (props: Omit<OptimizedImageProps, 'priority' | 'sizes'>) => (
    <OptimizedImage
      {...props}
      priority={true}
      sizes="150px"
      quality={95}
    />
  ),
}

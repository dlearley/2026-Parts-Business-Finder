import compression from 'compression';
import { Request, Response, NextFunction } from 'express';

/**
 * Compression middleware configuration
 */
const compressionOptions: compression.CompressionOptions = {
  // Only compress responses larger than 1KB
  threshold: 1024,
  
  // Filter function to decide which responses to compress
  filter: (req: Request, res: Response) => {
    // Don't compress responses if client doesn't support it
    if (!compression.filter(req, res)) {
      return false;
    }
    
    // Don't compress responses that are already compressed
    const contentType = res.getHeader('Content-Type') as string;
    if (contentType && (
      contentType.includes('image/') ||
      contentType.includes('video/') ||
      contentType.includes('audio/') ||
      contentType.includes('font/') ||
      contentType.includes('application/zip') ||
      contentType.includes('application/x-gzip') ||
      contentType.includes('application/x-compressed-tar') ||
      contentType.includes('application/x-tar')
    )) {
      return false;
    }
    
    return true;
  },
  
  // Custom compression level (1-9)
  level: 6,
  
  // Window bits for the deflate stream
  windowBits: 15,
  
  // Memory level for the deflate stream (1-9)
  memLevel: 8,
  
  // Strategy for compression
  strategy: 0
};

/**
 * Create compression middleware
 */
export const compressionMiddleware = compression(compressionOptions);
import { Request, Response, NextFunction } from 'express';
import xss from 'xss';

/**
 * XSS sanitization options
 */
const xssOptions = {
  removeScript: true,
  removeStyle: true,
  removeEventHandlers: true,
  whiteList: {
    b: [], i: [], em: [], strong: [], u: [], p: [], br: [],
    div: [], span: [], h1: [], h2: [], h3: [], h4: [], h5: [], h6: [],
    ul: [], ol: [], li: [], blockquote: [], code: [], pre: [],
    a: ['href', 'title', 'target'],
    table: [], thead: [], tbody: [], tr: [], th: [], td: [],
    img: ['src', 'alt', 'title', 'width', 'height'],
    form: [], input: ['type', 'name', 'value', 'placeholder'],
    textarea: ['name', 'placeholder', 'rows', 'cols'],
    select: ['name'], option: ['value'],
  },
  stripIgnoreTag: true,
  stripIgnoreTagBody: ['script', 'style'],
};

/**
 * Sanitize a string value
 */
function sanitizeString(value: string): string {
  if (typeof value !== 'string') {
    return value;
  }
  
  // Trim whitespace
  let sanitized = value.trim();
  
  // Remove HTML tags and dangerous content
  sanitized = xss(sanitized, xssOptions);
  
  // Remove null bytes and control characters
  sanitized = sanitized.replace(/\0/g, '');
  
  // Remove potential SQL injection patterns
  sanitized = sanitized.replace(/(\b(SELECT|INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|EXEC|UNION|SCRIPT)\b)/gi, '');
  
  return sanitized;
}

/**
 * Sanitize an object recursively
 */
function sanitizeObject(obj: any, visited = new WeakSet()): any {
  if (obj === null || obj === undefined) {
    return obj;
  }
  
  if (visited.has(obj)) {
    return obj;
  }
  visited.add(obj);
  
  if (typeof obj === 'string') {
    return sanitizeString(obj);
  }
  
  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeObject(item, visited));
  }
  
  if (typeof obj === 'object') {
    const sanitized: Record<string, any> = {};
    
    for (const [key, value] of Object.entries(obj)) {
      const sanitizedKey = sanitizeString(key);
      
      if (sanitizedKey.length > 100 || key !== sanitizedKey) {
        continue;
      }
      
      sanitized[sanitizedKey] = sanitizeObject(value, visited);
    }
    
    return sanitized;
  }
  
  return obj;
}

/**
 * Input sanitization middleware
 */
export const sanitizerMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // Sanitize request body
  if (req.body) {
    req.body = sanitizeObject(req.body);
  }
  
  // Sanitize query parameters
  if (req.query) {
    req.query = sanitizeObject(req.query);
  }
  
  // Sanitize URL parameters
  if (req.params) {
    req.params = sanitizeObject(req.params);
  }
  
  next();
};
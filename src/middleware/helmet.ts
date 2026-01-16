import helmet from 'helmet';

/**
 * Helmet configuration for security headers
 */
const helmetConfig = {
  // Don't expose PII in headers
  crossOriginEmbedderPolicy: false,
  
  // Content Security Policy
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  
  // DNS prefetch control
  dnsPrefetchControl: {
    allow: false,
  },
  
  // Frame options
  frameguard: {
    action: 'deny',
  },
  
  // Hide X-Powered-By header
  hidePoweredBy: true,
  
  // HTTP Strict Transport Security
  hsts: {
    maxAge: 31536000, // 1 year
    includeSubDomains: true,
    preload: true
  },
  
  // IE No Open
  ieNoOpen: true,
  
  // Don't infer content type
  noSniff: true,
  
  // Origin agent cluster
  originAgentCluster: true,
  
  // Permitted cross-domain policies
  permittedCrossDomainPolicies: {
    permittedPolicies: 'none',
  },
  
  // Referrer policy
  referrerPolicy: {
    policy: 'strict-origin-when-cross-origin',
  },
  
  // XSS Protection
  xssFilter: true,
  
  // Cross-Origin Resource Policy
  crossOriginResourcePolicy: {
    policy: 'same-site'
  }
};

/**
 * Create helmet middleware with custom configuration
 */
export const helmetMiddleware = helmet(helmetConfig);
// Re-export all types from database package
export * from '@pbf/database/src/types';

// ============================================================================
// API RESPONSE TYPES
// ============================================================================

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    hasNext?: boolean;
    hasPrev?: boolean;
  };
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

// ============================================================================
// AUTHENTICATION TYPES
// ============================================================================

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  organizationName?: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: 'Bearer';
}

export interface JwtPayload {
  userId: string;
  email: string;
  role: string;
  organizationId?: string;
  iat: number;
  exp: number;
}

// ============================================================================
// REQUEST/QUERY TYPES
// ============================================================================

export interface BusinessSearchParams extends PaginationParams {
  query?: string;
  industry?: string;
  location?: string;
  city?: string;
  state?: string;
  country?: string;
  tier?: string;
  isActive?: boolean;
  isVerified?: boolean;
  lat?: number;
  lng?: number;
  radius?: number; // in kilometers
}

export interface PartSearchParams extends PaginationParams {
  query?: string;
  category?: string;
  manufacturer?: string;
  supplier?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  tags?: string[];
}

export interface UserCreateRequest {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  role?: string;
  organizationId?: string;
}

export interface UserUpdateRequest {
  firstName?: string;
  lastName?: string;
  role?: string;
  isActive?: boolean;
  organizationId?: string;
}

export interface OrganizationCreateRequest {
  name: string;
  description?: string;
  website?: string;
  billingEmail?: string;
  tier?: string;
}

export interface OrganizationUpdateRequest {
  name?: string;
  description?: string;
  website?: string;
  billingEmail?: string;
  tier?: string;
  status?: string;
}

// ============================================================================
// GEOLOCATION TYPES
// ============================================================================

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface BoundingBox {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface LocationSearch {
  coordinates?: Coordinates;
  boundingBox?: BoundingBox;
  radius?: number; // in kilometers
}

// ============================================================================
// ERROR TYPES
// ============================================================================

export interface ValidationError {
  field: string;
  message: string;
  code: string;
}

export interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    validationErrors?: ValidationError[];
  };
}

// ============================================================================
// AUDIT TYPES
// ============================================================================

export interface AuditLogEntry {
  action: string;
  resource: string;
  resourceId?: string;
  changes?: Record<string, { old: unknown; new: unknown }>;
  metadata?: Record<string, unknown>;
}

// ============================================================================
// CONFIGURATION TYPES
// ============================================================================

export interface DatabaseConfig {
  url: string;
  poolSize: number;
  ssl: boolean;
  logging: boolean;
}

export interface RedisConfig {
  url: string;
  ttl: number;
  retryAttempts: number;
}

export interface JwtConfig {
  secret: string;
  refreshSecret: string;
  expiresIn: string;
  refreshExpiresIn: string;
}

export interface ServerConfig {
  port: number;
  host: string;
  corsOrigins: string[];
  rateLimit: {
    windowMs: number;
    max: number;
  };
  bodyLimit: string;
}

export interface SecurityConfig {
  bcryptRounds: number;
  sessionSecret: string;
  encryptionKey: string;
}

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  server: ServerConfig;
  database: DatabaseConfig;
  redis?: RedisConfig;
  jwt: JwtConfig;
  security: SecurityConfig;
  logging: {
    level: string;
    format: 'json' | 'text';
  };
}

// ============================================================================
// SEARCH & FILTER TYPES
// ============================================================================

export interface SearchFilters {
  [key: string]: unknown;
}

export interface SortOptions {
  field: string;
  order: 'asc' | 'desc';
}

export interface SearchOptions extends PaginationParams {
  filters?: SearchFilters;
  sort?: SortOptions[];
  include?: string[];
}

// ============================================================================
// BUSINESS LOGIC TYPES
// ============================================================================

export interface BusinessProfile {
  id: string;
  name: string;
  industry: string;
  description?: string;
  location: {
    address?: string;
    city?: string;
    state?: string;
    country?: string;
    coordinates?: Coordinates;
  };
  contact: {
    phone?: string;
    email?: string;
    website?: string;
  };
  services: string[];
  certifications: string[];
  tier: string;
  isVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface PartCatalogItem {
  id: string;
  partNumber: string;
  name: string;
  description?: string;
  category: string;
  price: number;
  stock: number;
  minStock: number;
  manufacturer?: string;
  supplier?: string;
  specifications?: Record<string, unknown>;
  images: string[];
  tags: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// ============================================================================
// UTILITY TYPES
// ============================================================================

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

export type RequiredFields<T, K extends keyof T> = T & Required<Pick<T, K>>;

export type CreateInput<T> = Omit<T, 'id' | 'createdAt' | 'updatedAt'>;

export type UpdateInput<T> = Partial<CreateInput<T>>;

// ============================================================================
// EXPORT CONSTANTS
// ============================================================================

export const DEFAULT_PAGINATION = {
  page: 1,
  limit: 20,
  sortBy: 'createdAt',
  sortOrder: 'desc' as const,
};

export const SUPPORTED_INDUSTRIES = [
  'AUTOMOTIVE',
  'AEROSPACE',
  'MANUFACTURING',
  'CONSTRUCTION',
  'ELECTRONICS',
  'ENERGY',
  'HEALTHCARE',
  'OTHER',
] as const;

export const ORGANIZATION_TIERS = [
  'FREE',
  'BASIC',
  'PREMIUM',
  'ENTERPRISE',
] as const;

export const BUSINESS_TIERS = [
  'STANDARD',
  'PREMIUM',
  'ENTERPRISE',
] as const;

export const USER_ROLES = [
  'ADMIN',
  'USER',
  'ORG_ADMIN',
  'ORG_USER',
] as const;
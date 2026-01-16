/**
 * User related types
 */
export interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  organizationId: string;
  roles?: string[];
  permissions?: string[];
  isActive: boolean;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Organization related types
 */
export interface Organization {
  id: string;
  name: string;
  description?: string;
  tier: 'free' | 'basic' | 'premium' | 'enterprise';
  status: 'active' | 'suspended' | 'inactive';
  settings: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Parts related types
 */
export interface Part {
  id: string;
  organizationId: string;
  partNumber: string;
  name: string;
  description?: string;
  category: string;
  price: number;
  stock: number;
  minimumStock: number;
  supplier?: string;
  specifications: Record<string, any>;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Business related types
 */
export interface Business {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  type: string;
  address: Address;
  contact: Contact;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Address type
 */
export interface Address {
  street: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
}

/**
 * Contact type
 */
export interface Contact {
  email?: string;
  phone?: string;
  website?: string;
}

/**
 * Authentication types
 */
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
}

export interface JwtPayload {
  sub: string;
  email: string;
  organizationId: string;
  roles?: string[];
  permissions?: string[];
  jti: string;
  type: 'access' | 'refresh';
  iat?: number;
  exp?: number;
  iss?: string;
  aud?: string;
}

/**
 * API Response types
 */
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: string[];
  requestId: string;
  timestamp: string;
}

export interface PaginatedResponse<T = any> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

/**
 * Request types
 */
export interface CreateUserRequest {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  roles?: string[];
}

export interface UpdateUserRequest {
  firstName?: string;
  lastName?: string;
  roles?: string[];
  isActive?: boolean;
}

export interface CreateOrganizationRequest {
  name: string;
  description?: string;
  tier?: 'free' | 'basic' | 'premium' | 'enterprise';
}

export interface CreatePartRequest {
  partNumber: string;
  name: string;
  description?: string;
  category: string;
  price: number;
  stock: number;
  minimumStock: number;
  supplier?: string;
  specifications?: Record<string, any>;
}

export interface CreateBusinessRequest {
  name: string;
  description?: string;
  type: string;
  address: Address;
  contact?: Contact;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

/**
 * Database types
 */
export interface DatabaseConnection {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  query(sql: string, params?: any[]): Promise<any>;
  transaction<T>(callback: (client: any) => Promise<T>): Promise<T>;
}

/**
 * Error types
 */
export interface ValidationError {
  field: string;
  message: string;
  code?: string;
}

/**
 * Test types
 */
export interface TestUser {
  id: string;
  email: string;
  password: string;
  organizationId: string;
  roles: string[];
  permissions: string[];
}

export interface TestOrganization {
  id: string;
  name: string;
  tier: 'free' | 'basic' | 'premium' | 'enterprise';
}

/**
 * Performance types
 */
export interface PerformanceMetrics {
  responseTime: number;
  throughput: number;
  memoryUsage: number;
  cpuUsage: number;
  errorRate: number;
}

/**
 * Security types
 */
export interface ApiKey {
  id: string;
  name: string;
  key: string;
  organizationId: string;
  userId: string;
  permissions: string[];
  rateLimit: number;
  isActive: boolean;
  lastUsedAt?: Date;
  expiresAt?: Date;
  createdAt: Date;
}

/**
 * Audit types
 */
export interface AuditLog {
  id: string;
  userId: string;
  action: string;
  resource: string;
  resourceId?: string;
  metadata: Record<string, any>;
  ipAddress: string;
  userAgent: string;
  createdAt: Date;
}
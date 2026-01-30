import type { Part, Category, Manufacturer, Vendor, VendorOffer, User, Review } from '@prisma/client';

// Extended types with relations
export interface PartWithRelations extends Part {
  category: Category;
  manufacturer: Manufacturer | null;
  vendorOffers: VendorOfferWithVendor[];
  favorites?: { id: string }[];
  reviews?: Review[];
  _count?: {
    favorites: number;
    reviews: number;
  };
}

export interface VendorOfferWithVendor extends VendorOffer {
  vendor: Vendor;
}

export interface CategoryWithChildren extends Category {
  children: CategoryWithChildren[];
  _count?: {
    parts: number;
  };
}

export interface VendorWithStats extends Vendor {
  _count?: {
    offers: number;
  };
}

// Search Types
export interface SearchFilters {
  query?: string;
  categories?: string[];
  manufacturers?: string[];
  priceMin?: number;
  priceMax?: number;
  stockStatus?: string[];
  condition?: string[];
  certifications?: string[];
  vendors?: string[];
  sortBy?: SortOption;
  sortOrder?: 'asc' | 'desc';
}

export type SortOption =
  | 'relevance'
  | 'price_low'
  | 'price_high'
  | 'rating'
  | 'newest'
  | 'popularity'
  | 'name_asc'
  | 'name_desc';

export interface SearchResults {
  parts: PartWithRelations[];
  totalCount: number;
  facets: SearchFacets;
  suggestions?: string[];
  spellingSuggestion?: string;
  page: number;
  pageSize: number;
  totalPages: number;
  latencyMs: number;
}

export interface SearchFacets {
  categories: FacetGroup;
  manufacturers: FacetGroup;
  priceRanges: PriceRangeFacet[];
  stockStatuses: FacetGroup;
  conditions: FacetGroup;
  certifications: FacetGroup;
}

export interface FacetGroup {
  items: FacetItem[];
  total: number;
}

export interface FacetItem {
  id: string;
  name: string;
  count: number;
  selected?: boolean;
}

export interface PriceRangeFacet {
  min: number;
  max: number;
  count: number;
  selected?: boolean;
}

// Pagination
export interface PaginationParams {
  page: number;
  pageSize: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasMore: boolean;
}

// User Preferences
export interface UserPreferences {
  currency: string;
  units: 'metric' | 'imperial';
  locale: string;
  trackingConsent: boolean;
  emailNotifications: boolean;
  pushNotifications: boolean;
  defaultFilters?: Partial<SearchFilters>;
}

// Alerts
export interface AlertSettings {
  type: 'price' | 'stock';
  frequency: 'instant' | 'daily' | 'weekly';
  isActive: boolean;
}

// Comparison
export interface ComparisonData {
  id: string;
  name: string;
  shareId: string;
  parts: PartWithRelations[];
  createdAt: Date;
  updatedAt: Date;
}

// Reviews
export interface ReviewFormData {
  rating: number;
  title?: string;
  content: string;
}

export interface ReviewWithUser extends Review {
  user: {
    id: string;
    name: string | null;
    image: string | null;
  };
}

// Analytics
export interface AnalyticsEvent {
  type: string;
  properties: Record<string, string | number | boolean | null>;
  timestamp?: Date;
}

export interface PerformanceMetrics {
  lcp: number;
  fid: number;
  cls: number;
  ttfb: number;
}

// Recommendations
export interface RecommendationSection {
  type: string;
  title: string;
  description?: string;
  parts: PartWithRelations[];
}

// API Responses
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface ApiErrorResponse {
  success: false;
  error: string;
  code?: string;
  details?: Record<string, string>;
}

// Form Types
export interface SavedSearchFormData {
  name: string;
  alertEnabled: boolean;
  alertFrequency: 'instant' | 'daily' | 'weekly';
}

export interface PriceAlertFormData {
  partId: string;
  targetPrice: number;
  alertFrequency: 'instant' | 'daily' | 'weekly';
}

// Navigation
export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface NavItem {
  label: string;
  href: string;
  icon?: string;
  badge?: string | number;
  children?: NavItem[];
}

// Mobile specific
export interface TouchPoint {
  x: number;
  y: number;
  timestamp: number;
}

export interface SwipeDirection {
  direction: 'left' | 'right' | 'up' | 'down';
  velocity: number;
}

// Viewport
export type Breakpoint = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

export interface ViewportInfo {
  width: number;
  height: number;
  breakpoint: Breakpoint;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  orientation: 'portrait' | 'landscape';
}

// Theme
export type Theme = 'light' | 'dark' | 'system';

// Stock Status
export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'pre_order' | 'discontinued';

// Part Condition
export type PartCondition = 'new' | 'refurbished' | 'used';

// Common certifications
export const CERTIFICATIONS = [
  'UL',
  'CE',
  'RoHS',
  'ISO 9001',
  'ISO 14001',
  'FCC',
  'CSA',
  'TUV',
  'ATEX',
  'IP65',
  'IP67',
  'IP68',
] as const;

export type Certification = (typeof CERTIFICATIONS)[number];

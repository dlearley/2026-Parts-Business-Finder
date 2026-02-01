// API Types for the AI-powered parts search system

export interface ParsedQuery {
  original: string;
  intent: {
    intent: string;
    confidence: number;
    sub_intent?: string;
  };
  entities: QueryEntity[];
  structured_filters: StructuredFilters;
  confidence_score: number;
  processing_time_ms: number;
  suggestions: string[];
}

export interface QueryEntity {
  text: string;
  type: string;
  value: any;
  confidence: number;
  position: {
    start: number;
    end: number;
  };
}

export interface StructuredFilters {
  text_search: string[];
  part_types: string[];
  specifications: Record<string, any>;
  manufacturer?: string;
  price_range?: number | { min: number; max: number };
  size?: number;
  weight?: number;
}

export interface SearchResult {
  id: string;
  name: string;
  description?: string;
  price: number;
  currency: string;
  manufacturer: string;
  part_number?: string;
  sku?: string;
  category: string;
  subcategory?: string;
  specifications: Record<string, any>;
  image_url?: string;
  availability: string;
  score?: number;
  explanation?: string;
}

export interface ImageSearchResult {
  success: boolean;
  search_id: string;
  processing_time_ms: number;
  confidence_score: number;
  similar_parts: SimilarPart[];
  ocr_result: OCRResult;
  extracted_features: Record<string, any>;
  recommendations: string[];
  suggestions?: string[];
}

export interface SimilarPart {
  part: SearchResult;
  similarity_score: number;
  match_reasons: string[];
}

export interface OCRResult {
  extracted_text: string;
  part_numbers: string[];
  specifications: Record<string, any>;
  confidence: number;
}

export interface RecommendationResult {
  recommendations: Recommendation[];
  context: RecommendationContext;
  performance: PerformanceMetrics;
  metadata: {
    recommendation_type: string;
    algorithm: string;
    generated_at: number;
  };
}

export interface Recommendation {
  part_id: string;
  score: number;
  confidence: number;
  recommendation_type: string;
  explanation: string;
  item_profile: Record<string, any>;
  reasons?: string[];
}

export interface RecommendationContext {
  user_id?: string;
  current_part_id?: string;
  session_id?: string;
  generation_time_ms: number;
}

export interface PerformanceMetrics {
  generation_time_ms: number;
  confidence: number;
  recommendation_count: number;
}

export interface ChatResponse {
  success: boolean;
  conversation_id: string;
  response: {
    text: string;
    intent: string;
    confidence: number;
    entities: Record<string, any>;
    suggestions: string[];
    escalation_needed: boolean;
    confidence_score: number;
  };
  performance: {
    response_time_ms: number;
    confidence: number;
    escalation_triggers: boolean;
  };
  metadata: {
    timestamp: number;
    message_id: string;
    conversation_context: any;
  };
}

export interface ChatMessage {
  message_id: string;
  content: string;
  message_type: 'user' | 'bot' | 'system';
  timestamp: string;
  intent?: string;
  entities?: Record<string, any>;
  confidence?: number;
  response?: string;
  escalation_triggered?: boolean;
  response_time_ms?: number;
}

export interface SimilarityResult {
  success: boolean;
  target_part_id: string;
  similar_parts: SimilarPartRelationship[];
  filters: {
    similarity_type?: string;
    limit: number;
    min_confidence: number;
  };
  performance: {
    processing_time_ms: number;
    total_found: number;
    after_filtering: number;
  };
  metadata: {
    algorithm: string;
    confidence_threshold: number;
  };
}

export interface SimilarPartRelationship {
  part_id: string;
  similarity_score: number;
  confidence: number;
  recommendation_type: string;
  explanation: string;
  item_profile: Record<string, any>;
}

export interface CompatibilityResult {
  success: boolean;
  compatibility_result: {
    compatible: boolean;
    confidence: number;
    compatibility_factors: string[];
    incompatibilities: string[];
    explanations: string[];
  };
  analysis: {
    part_a_id: string;
    part_b_id: string;
    analysis_types: string[];
  };
  performance: {
    processing_time_ms: number;
  };
  metadata: {
    algorithm: string;
  };
}

// UI Component Props Types
export interface SearchBoxProps {
  onSearch: (query: string) => void;
  loading?: boolean;
  suggestions?: string[];
  placeholder?: string;
}

export interface ImageUploadProps {
  onImageUpload: (file: File) => void;
  loading?: boolean;
  maxSize?: number;
  supportedFormats?: string[];
}

export interface RecommendationCardProps {
  recommendation: Recommendation;
  onClick: (partId: string) => void;
  onFeedback?: (partId: string, rating: number) => void;
}

export interface ChatInterfaceProps {
  conversationId?: string;
  onMessageSend: (message: string, conversationId?: string) => void;
  messages: ChatMessage[];
  loading?: boolean;
  suggestions?: string[];
}

export interface SimilarityGridProps {
  targetPartId: string;
  similarParts: SimilarPartRelationship[];
  loading?: boolean;
  onPartClick: (partId: string) => void;
}

// Analytics and Metrics Types
export interface AnalyticsData {
  time_range: string;
  total_queries: number;
  average_confidence: number;
  performance_metrics: {
    average_processing_time_ms: number;
    average_response_time_ms: number;
    success_rate: number;
  };
  user_satisfaction: {
    average_rating: number;
    feedback_count: number;
  };
}

// Form Types
export interface SearchFormData {
  query: string;
  filters: {
    category?: string;
    manufacturer?: string;
    price_range?: { min: number; max: number };
    specifications?: Record<string, any>;
  };
}

export interface FeedbackFormData {
  rating: number;
  comments?: string;
  helpful: boolean;
}

// API Error Types
export interface APIError {
  error: string;
  detail: string;
  timestamp: number;
  path?: string;
}

// Configuration Types
export interface ServiceHealth {
  status: 'healthy' | 'degraded' | 'unhealthy';
  service: string;
  timestamp: number;
  models_loaded?: Record<string, boolean>;
  capabilities?: Record<string, boolean>;
  performance?: Record<string, number>;
}

// Navigation and Layout Types
export interface NavigationItem {
  name: string;
  href: string;
  icon: React.ComponentType<any>;
  current?: boolean;
}

export interface TabItem {
  name: string;
  id: string;
  current?: boolean;
}

// Utility Types
export type LoadingState = 'idle' | 'loading' | 'success' | 'error';

export interface AsyncState<T> {
  data?: T;
  error?: APIError;
  loading: boolean;
}

export type SortOrder = 'asc' | 'desc';

export interface SortConfig {
  key: string;
  order: SortOrder;
}

export interface PaginationConfig {
  page: number;
  limit: number;
  total: number;
}

export interface FilterConfig {
  category?: string;
  manufacturer?: string;
  priceRange?: { min: number; max: number };
  availability?: string[];
  rating?: number;
}

// Export utility type for component props
export type ComponentProps<T> = T & {
  className?: string;
  children?: React.ReactNode;
};
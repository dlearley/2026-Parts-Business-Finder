// Shared types and interfaces for Vendor Intelligence Module

export interface Vendor {
  vendor_id: string;
  name: string;
  country?: string;
  contact_email?: string;
  contact_phone?: string;
  payment_terms?: string;
  website?: string;
  established_year?: number;
  employee_count?: number;
  certifications?: string[];
  status: 'active' | 'inactive' | 'suspended';
  created_at: Date;
  updated_at: Date;
}

export interface VendorScorecard {
  scorecard_id: string;
  vendor_id: string;
  overall_score: number;
  quality_score: number;
  reliability_score: number;
  responsiveness_score: number;
  price_score: number;
  growth_score: number;
  tier: 'platinum' | 'gold' | 'silver' | 'bronze';
  trend: 'improving' | 'stable' | 'declining';
  calculated_at: Date;
  valid_until: Date;
}

export interface VendorPerformanceMetrics {
  id: number;
  vendor_id: string;
  date: Date;
  on_time_delivery_pct: number;
  average_lead_time_days: number;
  availability_pct: number;
  defect_rate_pct: number;
  return_rate_pct: number;
  response_time_hours: number;
  resolution_time_hours: number;
  orders_shipped: number;
  orders_on_time: number;
  defective_items: number;
  returned_items: number;
  revenue: number;
}

export interface VendorPricing {
  id: number;
  vendor_id: string;
  part_id: string;
  part_name?: string;
  category?: string;
  price: number;
  effective_date: Date;
  expired_date?: Date;
  discount_pct: number;
  moq?: number;
  currency: string;
}

export interface VendorContract {
  contract_id: string;
  vendor_id: string;
  contract_name: string;
  start_date: Date;
  end_date: Date;
  payment_terms?: string;
  volume_commitment?: number;
  price_freeze_until?: Date;
  penalty_clause?: string;
  status: 'active' | 'expired' | 'terminated' | 'pending';
}

export interface VendorIssue {
  issue_id: string;
  vendor_id: string;
  issue_type: 'quality' | 'delivery' | 'pricing' | 'communication' | 'compliance' | 'other';
  severity: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  description?: string;
  status: 'open' | 'in_progress' | 'resolved' | 'escalated' | 'closed';
  reported_by?: string;
  assigned_to?: string;
  created_at: Date;
  resolved_at?: Date;
  resolution_notes?: string;
  resolution_time_hours?: number;
}

export interface VendorRiskScore {
  risk_id: string;
  vendor_id: string;
  overall_risk_score: number;
  concentration_risk: number;
  quality_risk: number;
  delivery_risk: number;
  financial_risk: number;
  geopolitical_risk: number;
  risk_factors: string[];
  recommendations: string[];
  assessed_at: Date;
}

export interface VendorOrder {
  order_id: string;
  vendor_id: string;
  order_number: string;
  order_date: Date;
  promised_delivery_date?: Date;
  actual_delivery_date?: Date;
  order_value?: number;
  order_status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  parts_count: number;
  defective_parts_count: number;
  returned_parts_count: number;
}

// Analytics and reporting types
export interface SpendAnalysis {
  vendor_id: string;
  vendor_name: string;
  category: string;
  total_spend: number;
  order_count: number;
  avg_order_value: number;
  ytd_spend: number;
  yoy_change_pct: number;
}

export interface LeadTimeAnalysis {
  vendor_id: string;
  vendor_name: string;
  avg_lead_time: number;
  min_lead_time: number;
  max_lead_time: number;
  median_lead_time: number;
  std_dev_lead_time: number;
  trend: 'improving' | 'stable' | 'declining';
}

export interface PriceBenchmark {
  part_id: string;
  part_name: string;
  category: string;
  market_avg_price: number;
  vendor_prices: Array<{
    vendor_id: string;
    vendor_name: string;
    price: number;
    discount_pct: number;
  }>;
  price_index: number; // -50 to +50 range
  price_volatility: number;
}

export interface SupplyChainHealth {
  overall_score: number;
  single_source_items: number;
  total_items: number;
  backorder_incidents: number;
  supply_disruptions: number;
  risk_breakdown: {
    concentration_risk: number;
    quality_risk: number;
    delivery_risk: number;
    financial_risk: number;
  };
}

export interface CategoryAnalysis {
  category: string;
  supplier_count: number;
  total_spend: number;
  concentration_ratio: number; // Top 3 suppliers / total spend
  avg_price_trend: 'increasing' | 'stable' | 'decreasing';
  availability_rate: number;
  recommendations: string[];
}

export interface SourcingRecommendation {
  recommendation_id: string;
  category: string;
  current_vendor_id?: string;
  recommended_vendor_id: string;
  impact_estimate: {
    cost_savings_pct: number;
    quality_improvement_pct: number;
    delivery_improvement_pct: number;
    risk_reduction_score: number;
  };
  implementation_effort: 'low' | 'medium' | 'high';
  confidence_score: number;
  reasoning: string;
}

// API Response types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface VendorComparison {
  vendors: Array<{
    vendor_id: string;
    vendor_name: string;
    overall_score: number;
    quality_score: number;
    reliability_score: number;
    responsiveness_score: number;
    price_score: number;
    growth_score: number;
    tier: string;
    lead_time_days: number;
    on_time_pct: number;
    defect_rate_pct: number;
    cost_per_unit: number;
  }>;
  metrics: string[];
  best_performers: Record<string, string>; // metric -> vendor_id
  recommendations: string[];
}

// Dashboard types
export interface DashboardMetrics {
  total_vendors: number;
  active_contracts: number;
  avg_vendor_score: number;
  top_performer: {
    vendor_id: string;
    vendor_name: string;
    score: number;
  };
  risk_alerts: number;
  pending_issues: number;
  total_spend_ytd: number;
  cost_savings_opportunities: number;
}

export interface PerformanceTrend {
  date: string;
  metric: string;
  value: number;
  vendor_id?: string;
}

export interface RiskAlert {
  alert_id: string;
  vendor_id: string;
  vendor_name: string;
  alert_type: 'quality' | 'delivery' | 'pricing' | 'availability' | 'financial';
  severity: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  description: string;
  threshold_value: number;
  current_value: number;
  created_at: Date;
  recommended_action: string;
}
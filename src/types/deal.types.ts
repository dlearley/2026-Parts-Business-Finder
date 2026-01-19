export interface User {
  user_id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: 'sales_rep' | 'sales_manager' | 'director' | 'admin';
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface Lead {
  lead_id: string;
  email?: string;
  company_name?: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  lead_score: number;
  lead_status: string;
  source?: string;
  industry?: string;
  created_at: Date;
  updated_at: Date;
}

export interface Account {
  account_id: string;
  account_name: string;
  industry?: string;
  website?: string;
  phone?: string;
  address?: string;
  annual_revenue?: number;
  employee_count?: number;
  created_at: Date;
  updated_at: Date;
}

export interface Contact {
  contact_id: string;
  account_id: string;
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  title?: string;
  is_primary: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface DealStage {
  stage_id: string;
  stage_name: string;
  stage_order: number;
  probability_default: number;
  description?: string;
  color: string;
  entry_criteria?: string;
  exit_criteria?: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface Deal {
  deal_id: string;
  lead_id?: string;
  account_id?: string;
  primary_contact_id?: string;
  primary_owner_id?: string;
  secondary_owner_id?: string;
  title: string;
  description?: string;
  amount_quoted?: number;
  amount_estimated?: number;
  amount_actual?: number;
  probability: number;
  current_stage: string;
  expected_close_date?: Date;
  actual_close_date?: Date;
  deal_type?: string;
  status: 'open' | 'won' | 'lost';
  health_score: number;
  created_at: Date;
  updated_at: Date;
  created_by?: string;
  updated_by?: string;
  days_in_stage: number;
  days_in_pipeline: number;
}

export interface DealActivity {
  activity_id: string;
  deal_id: string;
  activity_type: 'call' | 'meeting' | 'email' | 'task' | 'note';
  title: string;
  description?: string;
  notes?: string;
  user_id?: string;
  activity_date: Date;
  duration_minutes?: number;
  is_completed: boolean;
  due_date?: Date;
  attachments?: any[];
  created_at: Date;
  created_by?: string;
}

export interface DealMilestone {
  milestone_id: string;
  deal_id: string;
  milestone_name: string;
  description?: string;
  target_date?: Date;
  actual_date?: Date;
  status: 'pending' | 'completed' | 'overdue';
  created_at: Date;
}

export interface DealHistory {
  history_id: string;
  deal_id: string;
  field_changed: string;
  old_value?: string;
  new_value?: string;
  changed_at: Date;
  changed_by?: string;
}

export interface DealCustomField {
  custom_field_id: string;
  field_name: string;
  field_type: 'text' | 'number' | 'dropdown' | 'date' | 'currency' | 'checkbox';
  field_config?: any;
  is_required: boolean;
  created_at: Date;
  created_by?: string;
}

export interface DealCustomFieldValue {
  field_value_id: string;
  deal_id: string;
  custom_field_id: string;
  value?: string;
  created_at: Date;
  updated_at: Date;
}

export interface DealForecast {
  forecast_id: string;
  user_id?: string;
  team_id?: string;
  forecast_period: 'monthly' | 'quarterly' | 'annual';
  forecast_value: number;
  actual_value?: number;
  period_start: Date;
  period_end: Date;
  created_at: Date;
}

export interface DealProduct {
  deal_product_id: string;
  deal_id: string;
  product_id?: string;
  sku?: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  margin_percent?: number;
  created_at: Date;
}

// API Request/Response Types
export interface CreateDealRequest {
  lead_id?: string;
  account_id?: string;
  primary_contact_id?: string;
  primary_owner_id?: string;
  title: string;
  description?: string;
  amount_quoted?: number;
  amount_estimated?: number;
  deal_type?: string;
  expected_close_date?: Date;
  custom_fields?: Record<string, any>;
}

export interface UpdateDealRequest {
  title?: string;
  description?: string;
  amount_quoted?: number;
  amount_estimated?: number;
  amount_actual?: number;
  probability?: number;
  current_stage?: string;
  expected_close_date?: Date;
  deal_type?: string;
  status?: 'open' | 'won' | 'lost';
  health_score?: number;
}

export interface DealFilters {
  stage?: string;
  owner?: string;
  status?: string;
  deal_type?: string;
  min_amount?: number;
  max_amount?: number;
  expected_close_start?: Date;
  expected_close_end?: Date;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface PipelineSummary {
  stage_id: string;
  stage_name: string;
  deals_count: number;
  total_value: number;
  weighted_value: number;
  deals: Deal[];
}

export interface ForecastData {
  total_pipeline_value: number;
  weighted_pipeline_value: number;
  by_stage: Array<{
    stage_id: string;
    stage_name: string;
    total_value: number;
    weighted_value: number;
    deal_count: number;
  }>;
}

export interface AnalyticsData {
  average_deal_size: number;
  average_time_to_close: number;
  conversion_rate: number;
  win_rate: number;
  top_performers: Array<{
    user_id: string;
    user_name: string;
    deals_closed: number;
    total_value: number;
  }>;
}

export interface CreateActivityRequest {
  activity_type: 'call' | 'meeting' | 'email' | 'task' | 'note';
  title: string;
  description?: string;
  notes?: string;
  user_id?: string;
  activity_date: Date;
  duration_minutes?: number;
  due_date?: Date;
  attachments?: any[];
}

export interface BulkUpdateRequest {
  deal_ids: string[];
  updates: {
    current_stage?: string;
    primary_owner_id?: string;
    probability?: number;
  };
}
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
  expected_close_date?: string;
  actual_close_date?: string;
  deal_type?: string;
  status: 'open' | 'won' | 'lost';
  health_score: number;
  created_at: string;
  updated_at: string;
  created_by?: string;
  updated_by?: string;
  days_in_stage: number;
  days_in_pipeline: number;
  stage_name?: string;
  owner_first_name?: string;
  owner_last_name?: string;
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
  created_at: string;
  updated_at: string;
  deals_count?: number;
  total_value?: number;
  weighted_value?: number;
}

export interface DealActivity {
  activity_id: string;
  deal_id: string;
  activity_type: 'call' | 'meeting' | 'email' | 'task' | 'note';
  title: string;
  description?: string;
  notes?: string;
  user_id?: string;
  activity_date: string;
  duration_minutes?: number;
  is_completed: boolean;
  due_date?: string;
  attachments?: any[];
  created_at: string;
  created_by?: string;
  first_name?: string;
  last_name?: string;
}

export interface PipelineStats {
  total_deals: number;
  total_pipeline_value: number;
  weighted_pipeline_value: number;
  average_probability: number;
  average_days_in_stage: number;
}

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
  expected_close_date?: string;
}

export interface CreateActivityRequest {
  activity_type: 'call' | 'meeting' | 'email' | 'task' | 'note';
  title: string;
  description?: string;
  notes?: string;
  user_id?: string;
  activity_date: string;
  duration_minutes?: number;
  due_date?: string;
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
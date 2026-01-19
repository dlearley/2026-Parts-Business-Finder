// =====================================================
// COMMON TYPES
// =====================================================

export interface PaginationParams {
  page?: number;
  limit?: number;
  sort?: string;
  order?: 'ASC' | 'DESC';
}

export interface TimeRange {
  start: Date;
  end: Date;
}

export interface DateRange {
  from: string;
  to: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// =====================================================
// USER & ORGANIZATION TYPES
// =====================================================

export type UserRole = 'admin' | 'dealer' | 'supplier' | 'viewer';

export interface User {
  user_id: string;
  role: UserRole;
  organization_id?: string;
  email: string;
  first_name?: string;
  last_name?: string;
  created_at: Date;
  updated_at: Date;
  is_active: boolean;
}

export type OrganizationType = 'dealership' | 'supplier' | 'other';

export interface Organization {
  organization_id: string;
  name: string;
  type: OrganizationType;
  tier: string;
  settings: Record<string, any>;
  created_at: Date;
  updated_at: Date;
}

// =====================================================
// EVENT TRACKING TYPES
// =====================================================

export interface AnalyticsEvent {
  event_id: string;
  event_type: string;
  user_id?: string;
  session_id?: string;
  properties: Record<string, any>;
  context: Record<string, any>;
  ip_address?: string;
  user_agent?: string;
  timestamp: Date;
  processed: boolean;
}

export type EventType =
  | 'page_view'
  | 'search'
  | 'search_result_click'
  | 'match_request'
  | 'match_received'
  | 'lead_created'
  | 'lead_updated'
  | 'lead_converted'
  | 'deal_created'
  | 'deal_updated'
  | 'deal_won'
  | 'deal_lost'
  | 'user_login'
  | 'user_logout'
  | 'user_signup'
  | 'session_start'
  | 'session_end'
  | 'form_submit'
  | 'file_upload'
  | 'api_call'
  | 'error'
  | 'custom';

export interface UserSession {
  session_id: string;
  user_id?: string;
  ip_address?: string;
  user_agent?: string;
  referrer?: string;
  landing_page?: string;
  exit_page?: string;
  page_views: number;
  duration_seconds?: number;
  start_time: Date;
  end_time?: Date;
  device_type?: string;
  browser?: string;
  os?: string;
  location_country?: string;
  location_region?: string;
  location_city?: string;
  properties: Record<string, any>;
}

// =====================================================
// METRICS TYPES
// =====================================================

export interface MetricSnapshot {
  snapshot_id: string;
  metric_key: string;
  metric_value: number;
  dimension_values: Record<string, any>;
  tags: Record<string, any>;
  timestamp: Date;
  organization_id?: string;
  user_id?: string;
}

export type AggregationType = 'sum' | 'avg' | 'count' | 'min' | 'max';
export type TimeBucket = 'minute' | 'hour' | 'day' | 'week' | 'month' | 'quarter' | 'year';

export interface MetricAggregate {
  aggregate_id: string;
  metric_key: string;
  aggregation_type: AggregationType;
  dimension_values: Record<string, any>;
  time_bucket: TimeBucket;
  start_time: Date;
  end_time: Date;
  value: number;
  count: number;
  last_updated: Date;
}

export interface MetricQuery {
  metric_key: string;
  time_range: TimeRange;
  dimensions?: string[];
  filters?: Record<string, any>;
  aggregation_type?: AggregationType;
  time_bucket?: TimeBucket;
}

export interface MetricDataPoint {
  timestamp: Date;
  value: number;
  dimensions?: Record<string, any>;
}

export interface TrendingMetric {
  metric_key: string;
  current_value: number;
  previous_value: number;
  change_percent: number;
  trend: 'up' | 'down' | 'stable';
  data_points: MetricDataPoint[];
}

// =====================================================
// DASHBOARD TYPES
// =====================================================

export type DashboardTemplateType = 'executive' | 'dealer' | 'supplier' | 'admin' | 'custom';

export type WidgetType =
  | 'kpi_card'
  | 'line_chart'
  | 'bar_chart'
  | 'pie_chart'
  | 'heatmap'
  | 'table'
  | 'funnel'
  | 'cohort';

export interface Dashboard {
  dashboard_id: string;
  name: string;
  description?: string;
  template_type: DashboardTemplateType;
  owner_id: string;
  is_public: boolean;
  is_template: boolean;
  layout: DashboardLayout[];
  settings: Record<string, any>;
  refresh_interval_seconds: number;
  created_at: Date;
  updated_at: Date;
}

export interface DashboardLayout {
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
  minW?: number;
  minH?: number;
  maxW?: number;
  maxH?: number;
}

export interface DashboardWidget {
  widget_id: string;
  dashboard_id: string;
  widget_type: WidgetType;
  title?: string;
  position_x: number;
  position_y: number;
  width: number;
  height: number;
  config: Record<string, any>;
  query_config: WidgetQueryConfig;
  created_at: Date;
  updated_at: Date;
}

export interface WidgetQueryConfig {
  metric_key?: string;
  time_range?: DateRange;
  dimensions?: string[];
  filters?: Record<string, any>;
  aggregation_type?: AggregationType;
  time_bucket?: TimeBucket;
  chart_config?: Record<string, any>;
  limit?: number;
}

export interface KPIConfig {
  metric_key: string;
  label: string;
  format: 'number' | 'currency' | 'percentage' | 'duration';
  show_trend: boolean;
  show_change: boolean;
  comparison_period?: 'previous_period' | 'same_period_last_year' | 'custom';
  custom_comparison?: DateRange;
}

export interface ChartConfig {
  type: 'line' | 'bar' | 'area' | 'pie' | 'donut' | 'scatter';
  show_legend: boolean;
  show_grid: boolean;
  show_tooltip: boolean;
  color_scheme?: string[];
  x_axis_label?: string;
  y_axis_label?: string;
  stacked?: boolean;
}

// =====================================================
// FUNNEL TYPES
// =====================================================

export interface Funnel {
  funnel_id: string;
  name: string;
  description?: string;
  steps: FunnelStep[];
  window_days: number;
  created_by: string;
  created_at: Date;
  updated_at: Date;
}

export interface FunnelStep {
  step_index: number;
  step_name: string;
  event_type: string;
  filters?: Record<string, any>;
}

export interface FunnelCompletion {
  completion_id: string;
  funnel_id: string;
  user_id?: string;
  session_id?: string;
  step_index: number;
  step_event_type: string;
  completed_at: Date;
  duration_seconds?: number;
  properties: Record<string, any>;
}

export interface FunnelResult {
  funnel_id: string;
  funnel_name: string;
  total_users: number;
  steps: FunnelStepResult[];
  overall_conversion_rate: number;
  drop_off_points: DropOffPoint[];
}

export interface FunnelStepResult {
  step_index: number;
  step_name: string;
  users: number;
  conversion_rate: number;
  cumulative_conversion_rate: number;
  drop_off_count: number;
  drop_off_rate: number;
}

export interface DropOffPoint {
  step_index: number;
  drop_off_count: number;
  drop_off_rate: number;
  reasons?: string[];
}

// =====================================================
// COHORT TYPES
// =====================================================

export interface Cohort {
  cohort_id: string;
  name: string;
  definition: CohortDefinition;
  cohort_date: Date;
  created_by: string;
  created_at: Date;
}

export interface CohortDefinition {
  type: 'signup_date' | 'first_purchase' | 'custom_event';
  event_type?: string;
  filters?: Record<string, any>;
  segments?: string[];
}

export interface CohortMember {
  member_id: string;
  cohort_id: string;
  user_id: string;
  joined_at: Date;
  properties: Record<string, any>;
}

export interface CohortActivity {
  activity_id: string;
  cohort_id: string;
  user_id: string;
  activity_date: Date;
  activities_count: number;
  properties: Record<string, any>;
}

export interface CohortAnalysis {
  cohort_id: string;
  cohort_name: string;
  cohort_date: Date;
  total_members: number;
  retention: CohortRetention[];
  metrics: CohortMetric[];
}

export interface CohortRetention {
  period: number; // Week 0, 1, 2, etc.
  period_type: 'day' | 'week' | 'month';
  active_users: number;
  retention_rate: number;
}

export interface CohortMetric {
  metric_name: string;
  values: Record<string, number>;
}

// =====================================================
// REPORT TYPES
// =====================================================

export type DeliveryMethod = 'email' | 'webhook' | 'manual';

export interface Report {
  report_id: string;
  name: string;
  description?: string;
  query_config: ReportQueryConfig;
  schedule_config: ScheduleConfig;
  delivery_method: DeliveryMethod;
  delivery_config: Record<string, any>;
  created_by: string;
  last_run_at?: Date;
  next_run_at?: Date;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface ReportQueryConfig {
  metrics: string[];
  dimensions?: string[];
  filters?: Record<string, any>;
  time_range?: DateRange;
  group_by?: string[];
  aggregations?: Record<string, AggregationType>;
}

export interface ScheduleConfig {
  frequency: 'once' | 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'custom';
  cron_expression?: string;
  timezone?: string;
  start_date?: Date;
  end_date?: Date;
}

export interface DeliveryConfig {
  recipients?: string[];
  subject?: string;
  message?: string;
  webhook_url?: string;
  webhook_headers?: Record<string, string>;
  format?: 'pdf' | 'csv' | 'json';
}

export interface ReportHistory {
  history_id: string;
  report_id: string;
  run_at: Date;
  status: 'success' | 'failed' | 'running';
  result_url?: string;
  record_count?: number;
  error_message?: string;
  duration_seconds?: number;
}

// =====================================================
// ALERT TYPES
// =====================================================

export type AlertRuleType = 'threshold' | 'percent_change' | 'anomaly_detection' | 'custom';
export type AlertSeverity = 'info' | 'warning' | 'critical';
export type AlertStatus = 'sent' | 'failed' | 'pending';

export interface AlertRule {
  alert_id: string;
  name: string;
  description?: string;
  metric_key: string;
  rule_type: AlertRuleType;
  condition_config: AlertConditionConfig;
  severity: AlertSeverity;
  notification_channels: NotificationChannel[];
  created_by: string;
  is_active: boolean;
  last_triggered_at?: Date;
  created_at: Date;
  updated_at: Date;
}

export interface AlertConditionConfig {
  operator: 'gt' | 'lt' | 'gte' | 'lte' | 'eq' | 'neq';
  threshold: number;
  time_window?: number; // minutes
  require_consecutive?: number;
}

export interface AlertConditionPercentChange {
  operator: 'increase' | 'decrease';
  threshold_percent: number;
  comparison_period: number; // minutes, hours, days
}

export interface AlertConditionAnomalyDetection {
  sensitivity: 'low' | 'medium' | 'high';
  std_dev_threshold?: number;
  lookback_period: number; // minutes, hours, days
}

export interface NotificationChannel {
  type: 'email' | 'webhook' | 'slack' | 'sms' | 'in_app';
  config: Record<string, any>;
}

export interface AlertNotification {
  notification_id: string;
  alert_id: string;
  metric_value?: number;
  threshold_value?: number;
  message?: string;
  status: AlertStatus;
  sent_at: Date;
  error_message?: string;
}

// =====================================================
// CRM INTEGRATION TYPES
// =====================================================

export type CRMType = 'crm_ultra' | 'salesforce' | 'hubspot' | 'pipedrive' | 'monday' | 'custom';
export type SyncStatus = 'active' | 'inactive' | 'error';
export type SyncDirection = 'inbound' | 'outbound' | 'bidirectional';

export interface CRMIntegration {
  integration_id: string;
  organization_id: string;
  crm_type: CRMType;
  name: string;
  config: Record<string, any>;
  field_mappings: Record<string, string>;
  sync_settings: SyncSettings;
  status: SyncStatus;
  last_sync_at?: Date;
  last_sync_status?: string;
  error_message?: string;
  created_at: Date;
  updated_at: Date;
}

export interface SyncSettings {
  sync_interval_minutes?: number;
  auto_sync: boolean;
  conflict_resolution: 'server_wins' | 'client_wins' | 'manual';
  entities: string[];
  fields: string[];
}

export type SyncType = 'full' | 'incremental' | 'manual' | 'webhook';
export type SyncStatusType = 'running' | 'success' | 'failed' | 'partial';

export interface CRMSyncLog {
  log_id: string;
  integration_id: string;
  sync_type: SyncType;
  direction?: SyncDirection;
  records_processed: number;
  records_created: number;
  records_updated: number;
  records_failed: number;
  status: SyncStatusType;
  started_at: Date;
  completed_at?: Date;
  error_details: any[];
}

export interface Lead {
  lead_id: string;
  crm_lead_id?: string;
  crm_integration_id?: string;
  user_id?: string;
  source?: string;
  status?: string;
  quality_score?: number;
  value?: number;
  probability?: number;
  properties: Record<string, any>;
  created_at_crm?: Date;
  updated_at_crm?: Date;
  first_seen_at: Date;
  last_seen_at: Date;
}

export interface Deal {
  deal_id: string;
  crm_deal_id?: string;
  crm_integration_id?: string;
  lead_id?: string;
  user_id?: string;
  deal_name?: string;
  stage?: string;
  value?: number;
  currency?: string;
  close_probability?: number;
  expected_close_date?: Date;
  properties: Record<string, any>;
  created_at_crm?: Date;
  updated_at_crm?: Date;
  created_at: Date;
  updated_at: Date;
}

// =====================================================
// EXTERNAL ANALYTICS TYPES
// =====================================================

export type AnalyticsProvider = 'google_analytics' | 'mixpanel' | 'amplitude' | 'segment' | 'custom';

export interface ExternalAnalyticsConnection {
  connection_id: string;
  organization_id: string;
  provider: AnalyticsProvider;
  name: string;
  config: Record<string, any>;
  metric_mappings: Record<string, string>;
  sync_settings: Record<string, any>;
  status: string;
  last_sync_at?: Date;
  error_message?: string;
  created_at: Date;
  updated_at: Date;
}

export interface ExternalSyncLog {
  log_id: string;
  connection_id: string;
  sync_type?: string;
  records_imported: number;
  status: string;
  started_at: Date;
  completed_at?: Date;
  error_message?: string;
}

// =====================================================
// INVENTORY METRICS TYPES
// =====================================================

export interface InventorySnapshot {
  snapshot_id: string;
  supplier_id?: string;
  part_id?: string;
  part_sku?: string;
  part_name?: string;
  stock_quantity: number;
  available_quantity: number;
  reserved_quantity: number;
  on_order_quantity: number;
  unit_cost?: number;
  value?: number;
  location?: string;
  properties: Record<string, any>;
  snapshot_date: Date;
  snapshot_time: Date;
}

export interface SupplierPerformance {
  metric_id: string;
  supplier_id: string;
  metric_date: Date;
  fulfillment_rate?: number;
  on_time_delivery_rate?: number;
  average_lead_time_days?: number;
  inventory_turnover_rate?: number;
  order_accuracy_rate?: number;
  return_rate?: number;
  total_orders: number;
  total_revenue: number;
  properties: Record<string, any>;
}

// =====================================================
// PERFORMANCE METRICS TYPES
// =====================================================

export interface APIPerformanceLog {
  log_id: string;
  endpoint: string;
  method: string;
  status_code: number;
  duration_ms: number;
  timestamp: Date;
  user_id?: string;
  ip_address?: string;
  user_agent?: string;
  error_message?: string;
}

export interface SearchPerformanceLog {
  log_id: string;
  search_query?: string;
  results_count: number;
  duration_ms: number;
  match_score?: number;
  timestamp: Date;
  user_id?: string;
  session_id?: string;
  filters?: Record<string, any>;
  sort_config?: Record<string, any>;
}

// =====================================================
// AUDIT TYPES
// =====================================================

export interface AuditLog {
  log_id: string;
  user_id?: string;
  action: string;
  entity_type?: string;
  entity_id?: string;
  old_values?: Record<string, any>;
  new_values?: Record<string, any>;
  ip_address?: string;
  user_agent?: string;
  timestamp: Date;
}

// =====================================================
// REQUEST/RESPONSE TYPES
// =====================================================

export interface CreateDashboardRequest {
  name: string;
  description?: string;
  template_type?: DashboardTemplateType;
  is_public?: boolean;
  layout?: DashboardLayout[];
  settings?: Record<string, any>;
  refresh_interval_seconds?: number;
  widgets?: CreateWidgetRequest[];
}

export interface CreateWidgetRequest {
  widget_type: WidgetType;
  title?: string;
  position_x: number;
  position_y: number;
  width: number;
  height: number;
  config: Record<string, any>;
  query_config: WidgetQueryConfig;
}

export interface UpdateDashboardRequest {
  name?: string;
  description?: string;
  is_public?: boolean;
  layout?: DashboardLayout[];
  settings?: Record<string, any>;
  refresh_interval_seconds?: number;
}

export interface CreateFunnelRequest {
  name: string;
  description?: string;
  steps: FunnelStep[];
  window_days?: number;
}

export interface CreateCohortRequest {
  name: string;
  definition: CohortDefinition;
  cohort_date?: Date;
}

export interface CreateReportRequest {
  name: string;
  description?: string;
  query_config: ReportQueryConfig;
  schedule_config: ScheduleConfig;
  delivery_method: DeliveryMethod;
  delivery_config: DeliveryConfig;
}

export interface CreateAlertRequest {
  name: string;
  description?: string;
  metric_key: string;
  rule_type: AlertRuleType;
  condition_config: any;
  severity: AlertSeverity;
  notification_channels: NotificationChannel[];
}

export interface CreateCRMIntegrationRequest {
  organization_id: string;
  crm_type: CRMType;
  name: string;
  config: Record<string, any>;
  field_mappings?: Record<string, string>;
  sync_settings?: SyncSettings;
}

export interface CreateExternalAnalyticsRequest {
  organization_id: string;
  provider: AnalyticsProvider;
  name: string;
  config: Record<string, any>;
  metric_mappings?: Record<string, string>;
  sync_settings?: Record<string, any>;
}

export interface TrackEventRequest {
  event_type: EventType | string;
  user_id?: string;
  session_id?: string;
  properties?: Record<string, any>;
  context?: Record<string, any>;
  timestamp?: Date;
}

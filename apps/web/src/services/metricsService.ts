import { api } from './api';

export interface MetricQuery {
  start_date: string;
  end_date: string;
  granularity?: 'hourly' | 'daily' | 'weekly' | 'monthly';
  filters?: Record<string, any>;
}

export interface MetricResult {
  metric_key: string;
  data: any[];
  metadata: {
    unit: string;
    format: string;
    trend?: number;
    description: string;
  };
}

export const metricsService = {
  async getMetric(metricKey: string, query: MetricQuery): Promise<MetricResult> {
    const response = await api.get<{ data: MetricResult }>(`/metrics/${metricKey}`, query);
    return response.data;
  },

  async getConversionFunnel(dateRange: { start_date: string; end_date: string }): Promise<any> {
    const response = await api.get<{ data: any }>('/metrics/conversions/funnel', dateRange);
    return response.data;
  },

  async getTrendingParts(limit = 10, timeframe = '7d', metric = 'searches'): Promise<any> {
    const response = await api.get<{ data: any }>('/metrics/trending/parts', {
      limit,
      timeframe,
      metric,
    });
    return response.data;
  },

  async getVendorPerformance(dateRange: { start_date: string; end_date: string }): Promise<any> {
    const response = await api.get<{ data: any }>('/metrics/vendor/performance', dateRange);
    return response.data;
  },

  async getTopSearchQueries(limit = 20, timeframe = '7d'): Promise<any> {
    const response = await api.get<{ data: any }>('/metrics/search/top-queries', {
      limit,
      timeframe,
    });
    return response.data;
  },
};

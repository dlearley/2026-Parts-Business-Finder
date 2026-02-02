import { api } from './api';

export interface Dashboard {
  id: string;
  name: string;
  description?: string;
  dashboard_type: string;
  owner_id: string;
  config: any;
  is_template: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateDashboardInput {
  name: string;
  description?: string;
  dashboard_type: string;
  config?: any;
  is_template?: boolean;
}

export interface UpdateDashboardInput {
  name?: string;
  description?: string;
  config?: any;
}

export const dashboardService = {
  async list(): Promise<Dashboard[]> {
    const response = await api.get<{ data: Dashboard[] }>('/dashboards');
    return response.data;
  },

  async getById(id: string): Promise<Dashboard> {
    const response = await api.get<{ data: Dashboard }>(`/dashboards/${id}`);
    return response.data;
  },

  async create(input: CreateDashboardInput): Promise<Dashboard> {
    const response = await api.post<{ data: Dashboard }>('/dashboards', input);
    return response.data;
  },

  async update(id: string, input: UpdateDashboardInput): Promise<Dashboard> {
    const response = await api.put<{ data: Dashboard }>(`/dashboards/${id}`, input);
    return response.data;
  },

  async delete(id: string): Promise<void> {
    await api.delete(`/dashboards/${id}`);
  },

  async share(id: string, shares: any[]): Promise<void> {
    await api.post(`/dashboards/${id}/share`, { shares });
  },

  async getShares(id: string): Promise<any[]> {
    const response = await api.get<{ data: any[] }>(`/dashboards/${id}/shares`);
    return response.data;
  },
};

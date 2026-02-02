import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { dashboardService, Dashboard } from '../services/dashboardService';
import { metricsService } from '../services/metricsService';
import { KPICard } from '../components/widgets/KPICard';
import { LineChart } from '../components/widgets/LineChart';
import { BarChart } from '../components/widgets/BarChart';
import { ArrowLeft, Download, Share2, RefreshCw } from 'lucide-react';

export default function DashboardViewerPage() {
  const { id } = useParams<{ id: string }>();
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [metrics, setMetrics] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (id) {
      loadDashboard();
    }
  }, [id]);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const data = await dashboardService.getById(id!);
      setDashboard(data);
      
      await loadMetrics(data.dashboard_type);
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  const loadMetrics = async (dashboardType: string) => {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 30);

    try {
      if (dashboardType === 'executive') {
        const [revenue, orders, aov, customers] = await Promise.all([
          metricsService.getMetric('total_revenue', {
            start_date: startDate.toISOString(),
            end_date: endDate.toISOString(),
            granularity: 'daily',
          }),
          metricsService.getMetric('total_orders', {
            start_date: startDate.toISOString(),
            end_date: endDate.toISOString(),
            granularity: 'daily',
          }),
          metricsService.getMetric('average_order_value', {
            start_date: startDate.toISOString(),
            end_date: endDate.toISOString(),
            granularity: 'daily',
          }),
          metricsService.getMetric('active_customers', {
            start_date: startDate.toISOString(),
            end_date: endDate.toISOString(),
            granularity: 'daily',
          }),
        ]);

        setMetrics({ revenue, orders, aov, customers });
      }
    } catch (err) {
      console.error('Failed to load metrics:', err);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/3"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
          <div className="h-96 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  if (error || !dashboard) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          {error || 'Dashboard not found'}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link 
                to="/dashboards" 
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
              </Link>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{dashboard.name}</h1>
                {dashboard.description && (
                  <p className="text-sm text-gray-600 mt-1">{dashboard.description}</p>
                )}
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <button 
                onClick={loadDashboard}
                className="flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                Refresh
              </button>
              <button className="flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
                <Share2 className="w-4 h-4" />
                Share
              </button>
              <button className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
                <Download className="w-4 h-4" />
                Export
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        {dashboard.dashboard_type === 'executive' && (
          <ExecutiveDashboard metrics={metrics} />
        )}
        
        {dashboard.dashboard_type === 'parts' && (
          <div className="text-center py-12 text-gray-500">
            Parts dashboard coming soon...
          </div>
        )}
        
        {!['executive', 'parts'].includes(dashboard.dashboard_type) && (
          <div className="text-center py-12 text-gray-500">
            Dashboard type "{dashboard.dashboard_type}" not yet implemented
          </div>
        )}
      </div>
    </div>
  );
}

function ExecutiveDashboard({ metrics }: { metrics: any }) {
  const getTotalValue = (data: any[]) => {
    if (!data || data.length === 0) return 0;
    return data.reduce((sum, item) => sum + (item.value || 0), 0);
  };

  const getLatestValue = (data: any[]) => {
    if (!data || data.length === 0) return 0;
    return data[data.length - 1]?.value || 0;
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <KPICard
          title="Total Revenue"
          value={getTotalValue(metrics.revenue?.data).toFixed(2)}
          unit="USD"
          description="Last 30 days"
          loading={!metrics.revenue}
        />
        <KPICard
          title="Total Orders"
          value={getTotalValue(metrics.orders?.data)}
          description="Last 30 days"
          loading={!metrics.orders}
        />
        <KPICard
          title="Average Order Value"
          value={getLatestValue(metrics.aov?.data).toFixed(2)}
          unit="USD"
          description="Current average"
          loading={!metrics.aov}
        />
        <KPICard
          title="Active Customers"
          value={getTotalValue(metrics.customers?.data)}
          description="Last 30 days"
          loading={!metrics.customers}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <LineChart
          title="Revenue Trend"
          data={metrics.revenue?.data || []}
          xKey="date"
          yKey="value"
          yLabel="Revenue (USD)"
          loading={!metrics.revenue}
        />
        <LineChart
          title="Orders Trend"
          data={metrics.orders?.data || []}
          xKey="date"
          yKey="value"
          yLabel="Orders"
          loading={!metrics.orders}
        />
      </div>
    </div>
  );
}

import { useState, useEffect } from 'react';
import { TrendingUp, TrendingDown, Minus, AlertTriangle, Users, FileText, DollarSign } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar } from 'recharts';
import { api } from '../utils/api';

interface DashboardMetrics {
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

interface TopVendor {
  vendor_id: string;
  name: string;
  overall_score: number;
  tier: string;
  trend: string;
  total_revenue: number;
}

interface RiskAlert {
  alert_id: string;
  vendor_name: string;
  alert_type: string;
  severity: string;
  title: string;
  description: string;
}

export default function Dashboard() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [topVendors, setTopVendors] = useState<TopVendor[]>([]);
  const [riskAlerts, setRiskAlerts] = useState<RiskAlert[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        
        // Fetch dashboard metrics
        const metricsResponse = await api.get('/analytics/spend?group_by=vendor');
        const vendors = metricsResponse.data?.data || [];
        
        // Calculate dashboard metrics
        const totalVendors = vendors.length;
        const avgScore = vendors.reduce((sum: number, v: any) => sum + (v.overall_score || 0), 0) / totalVendors || 0;
        const topPerformer = vendors.reduce((best: any, current: any) => 
          (current.overall_score || 0) > (best?.overall_score || 0) ? current : best
        , {});
        
        const spendYtd = vendors.reduce((sum: number, v: any) => sum + (v.total_spend || 0), 0);

        setMetrics({
          total_vendors: totalVendors,
          active_contracts: 18, // Mock data
          avg_vendor_score: Math.round(avgScore),
          top_performer: {
            vendor_id: topPerformer.vendor_id || '',
            vendor_name: topPerformer.name || 'N/A',
            score: Math.round(topPerformer.overall_score || 0)
          },
          risk_alerts: 3, // Mock data
          pending_issues: 5, // Mock data
          total_spend_ytd: spendYtd,
          cost_savings_opportunities: 12 // Mock data
        });

        // Set top vendors
        setTopVendors(vendors.slice(0, 10));

        // Mock risk alerts
        setRiskAlerts([
          {
            alert_id: '1',
            vendor_name: 'ABC Parts Corp',
            alert_type: 'Quality',
            severity: 'high',
            title: 'Quality Issues Detected',
            description: 'Defect rate increased by 30% in last 7 days'
          },
          {
            alert_id: '2', 
            vendor_name: 'Global Manufacturing Ltd',
            alert_type: 'Delivery',
            severity: 'medium',
            title: 'Delivery Delays',
            description: 'On-time delivery below 90% threshold'
          },
          {
            alert_id: '3',
            vendor_name: 'TechParts International',
            alert_type: 'Financial',
            severity: 'low',
            title: 'Price Increase Request',
            description: 'Vendor requesting 5% price increase'
          }
        ]);

      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'improving':
        return <TrendingUp className="w-4 h-4 text-green-600" />;
      case 'declining':
        return <TrendingDown className="w-4 h-4 text-red-600" />;
      default:
        return <Minus className="w-4 h-4 text-gray-600" />;
    }
  };

  const getTierColor = (tier: string) => {
    switch (tier) {
      case 'platinum':
        return 'vendor-tier-platinum';
      case 'gold':
        return 'vendor-tier-gold';
      case 'silver':
        return 'vendor-tier-silver';
      default:
        return 'vendor-tier-bronze';
    }
  };

  const getRiskColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'alert-critical';
      case 'high':
        return 'alert-high';
      case 'medium':
        return 'alert-medium';
      default:
        return 'alert-low';
    }
  };

  const mockPerformanceData = [
    { date: '2024-01', score: 78 },
    { date: '2024-02', score: 82 },
    { date: '2024-03', score: 79 },
    { date: '2024-04', score: 85 },
    { date: '2024-05', score: 88 },
    { date: '2024-06', score: 91 },
  ];

  const mockSpendData = [
    { name: 'ABC Parts', value: 35 },
    { name: 'Global Mfg', value: 28 },
    { name: 'Precision', value: 22 },
    { name: 'Others', value: 15 },
  ];

  const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444'];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="loading-spinner" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Vendor Intelligence Dashboard</h1>
        <p className="text-gray-600">Monitor vendor performance, manage risks, and optimize procurement decisions</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="metric-card">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <Users className="h-8 w-8 text-blue-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Total Vendors</p>
              <p className="text-2xl font-semibold text-gray-900">{metrics?.total_vendors}</p>
            </div>
          </div>
        </div>

        <div className="metric-card">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <FileText className="h-8 w-8 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Active Contracts</p>
              <p className="text-2xl font-semibold text-gray-900">{metrics?.active_contracts}</p>
            </div>
          </div>
        </div>

        <div className="metric-card">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <TrendingUp className="h-8 w-8 text-purple-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Avg Vendor Score</p>
              <p className="text-2xl font-semibold text-gray-900">{metrics?.avg_vendor_score}</p>
            </div>
          </div>
        </div>

        <div className="metric-card">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <DollarSign className="h-8 w-8 text-orange-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">YTD Spend</p>
              <p className="text-2xl font-semibold text-gray-900">
                ${(metrics?.total_spend_ytd || 0).toLocaleString()}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Performance Trends */}
        <div className="performance-chart">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Performance Trends</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={mockPerformanceData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis domain={[70, 100]} />
              <Tooltip />
              <Line 
                type="monotone" 
                dataKey="score" 
                stroke="#3B82F6" 
                strokeWidth={3}
                dot={{ fill: '#3B82F6', strokeWidth: 2, r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Revenue Distribution */}
        <div className="performance-chart">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Revenue Distribution</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={mockSpendData}
                cx="50%"
                cy="50%"
                outerRadius={100}
                dataKey="value"
                label={({ name, value }) => `${name}: ${value}%`}
              >
                {mockSpendData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top Vendors */}
        <div className="lg:col-span-2">
          <div className="bg-white shadow rounded-lg">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-medium text-gray-900">Top Performing Vendors</h3>
            </div>
            <div className="overflow-hidden">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Vendor</th>
                    <th>Score</th>
                    <th>Tier</th>
                    <th>Trend</th>
                    <th>Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {topVendors.slice(0, 5).map((vendor) => (
                    <tr key={vendor.vendor_id}>
                      <td className="font-medium text-gray-900">{vendor.name}</td>
                      <td>
                        <span className="text-lg font-semibold">{vendor.overall_score || 0}</span>
                      </td>
                      <td>
                        <span className={`vendor-tier-badge ${getTierColor(vendor.tier || 'bronze')}`}>
                          {vendor.tier || 'bronze'}
                        </span>
                      </td>
                      <td>{getTrendIcon(vendor.trend || 'stable')}</td>
                      <td>${(vendor.total_revenue || 0).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Risk Alerts */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Risk Alerts</h3>
          </div>
          <div className="p-6 space-y-4">
            {riskAlerts.map((alert) => (
              <div key={alert.alert_id} className={`p-4 rounded-lg border ${getRiskColor(alert.severity)}`}>
                <div className="flex items-start">
                  <AlertTriangle className="h-5 w-5 mt-0.5 mr-2 flex-shrink-0" />
                  <div className="flex-1">
                    <h4 className="font-medium">{alert.title}</h4>
                    <p className="text-sm mt-1">{alert.description}</p>
                    <p className="text-xs mt-2 opacity-75">{alert.vendor_name}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Performer Spotlight */}
      {metrics?.top_performer && (
        <div className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-medium">Top Performer This Month</h3>
              <p className="text-3xl font-bold mt-2">{metrics.top_performer.vendor_name}</p>
              <p className="text-blue-100 mt-1">
                Score: {metrics.top_performer.score}/100 • Tier: Platinum
              </p>
            </div>
            <div className="text-right">
              <TrendingUp className="h-12 w-12 text-blue-200" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
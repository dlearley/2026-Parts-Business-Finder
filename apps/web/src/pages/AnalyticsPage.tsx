import { Link } from 'react-router-dom';
import { BarChart3, TrendingUp, Users, ShoppingCart, Search, Package } from 'lucide-react';

export default function AnalyticsPage() {
  const dashboardTypes = [
    {
      id: 'executive',
      name: 'Executive Dashboard',
      description: 'High-level KPIs and business metrics for leadership',
      icon: TrendingUp,
      color: 'bg-blue-500',
    },
    {
      id: 'parts',
      name: 'Parts Performance',
      description: 'Track parts popularity, conversion rates, and inventory',
      icon: Package,
      color: 'bg-green-500',
    },
    {
      id: 'search',
      name: 'Search & Discovery',
      description: 'Monitor search trends, queries, and optimization opportunities',
      icon: Search,
      color: 'bg-purple-500',
    },
    {
      id: 'funnel',
      name: 'Customer Behavior',
      description: 'Analyze conversion funnels and customer journeys',
      icon: Users,
      color: 'bg-orange-500',
    },
    {
      id: 'vendor',
      name: 'Vendor Intelligence',
      description: 'Vendor performance, lead times, and quality metrics',
      icon: ShoppingCart,
      color: 'bg-red-500',
    },
    {
      id: 'financial',
      name: 'Revenue & Finance',
      description: 'Financial performance, margins, and profitability analysis',
      icon: BarChart3,
      color: 'bg-indigo-500',
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white">
        <div className="container mx-auto px-4 py-16">
          <h1 className="text-4xl font-bold mb-4">Analytics Dashboard</h1>
          <p className="text-xl text-blue-100">
            Real-time business intelligence and data-driven insights
          </p>
        </div>
      </div>

      <div className="container mx-auto px-4 py-12">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Pre-built Dashboards</h2>
          <p className="text-gray-600">
            Choose a dashboard to view detailed metrics and analytics
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
          {dashboardTypes.map((dashboard) => {
            const Icon = dashboard.icon;
            return (
              <Link
                key={dashboard.id}
                to="/dashboards"
                className="block bg-white rounded-lg shadow hover:shadow-xl transition-all p-6 group"
              >
                <div className="flex items-start gap-4">
                  <div className={`${dashboard.color} p-3 rounded-lg text-white group-hover:scale-110 transition-transform`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-gray-900 mb-2 group-hover:text-blue-600 transition-colors">
                      {dashboard.name}
                    </h3>
                    <p className="text-sm text-gray-600">
                      {dashboard.description}
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        <div className="bg-white rounded-lg shadow p-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Key Features</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">Real-time Updates</h3>
              <p className="text-sm text-gray-600">
                Metrics refresh automatically every 5-15 minutes for up-to-date insights
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">Custom Filters</h3>
              <p className="text-sm text-gray-600">
                Filter by date range, category, vendor, and more to drill down into data
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">Export & Share</h3>
              <p className="text-sm text-gray-600">
                Export dashboards as PDF/Excel and share with your team
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">KPI Alerts</h3>
              <p className="text-sm text-gray-600">
                Set up alerts to be notified when metrics exceed thresholds
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">Scheduled Reports</h3>
              <p className="text-sm text-gray-600">
                Automatically email reports daily, weekly, or monthly
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">Custom Dashboards</h3>
              <p className="text-sm text-gray-600">
                Create your own dashboards with drag-and-drop widgets
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

'use client';

import React, { useEffect, useState } from 'react';

interface MetricsSummary {
  totalViews: number;
  totalClicks: number;
  totalConversions: number;
  ctr: number;
  conversionRate: number;
  avgTimeSpent: number;
}

interface Coverage {
  totalUsers: number;
  personalizedUsers: number;
  coveragePercentage: number;
  avgSegmentsPerUser: number;
  avgRulesApplied: number;
}

interface RulePerformance {
  ruleId: string;
  ruleName: string;
  applicationsCount: number;
  metrics: MetricsSummary;
  effectivenessScore: number;
}

export const AnalyticsDashboard: React.FC = () => {
  const [metrics, setMetrics] = useState<MetricsSummary | null>(null);
  const [coverage, setCoverage] = useState<Coverage | null>(null);
  const [rulePerformance, setRulePerformance] = useState<RulePerformance[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({
    start: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    end: new Date().toISOString().split('T')[0],
  });

  useEffect(() => {
    fetchAnalytics();
  }, [dateRange]);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);

      const [metricsRes, coverageRes, rulesRes] = await Promise.all([
        fetch(
          `/api/v1/personalization/metrics?startDate=${dateRange.start}&endDate=${dateRange.end}`
        ),
        fetch(
          `/api/v1/personalization/analytics/coverage?startDate=${dateRange.start}&endDate=${dateRange.end}`
        ),
        fetch(
          `/api/v1/personalization/analytics/rule-performance?startDate=${dateRange.start}&endDate=${dateRange.end}`
        ),
      ]);

      if (metricsRes.ok) {
        const data = await metricsRes.json();
        setMetrics(data);
      }

      if (coverageRes.ok) {
        const data = await coverageRes.json();
        setCoverage(data);
      }

      if (rulesRes.ok) {
        const data = await rulesRes.json();
        setRulePerformance(data.performance || []);
      }
    } catch (err) {
      console.error('Failed to load analytics:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="analytics-skeleton">Loading analytics...</div>;
  }

  return (
    <div className="analytics-dashboard">
      <h1>Personalization Analytics</h1>

      <div className="date-range-selector">
        <label>Start Date:</label>
        <input
          type="date"
          value={dateRange.start}
          onChange={(e) =>
            setDateRange({ ...dateRange, start: e.target.value })
          }
        />
        <label>End Date:</label>
        <input
          type="date"
          value={dateRange.end}
          onChange={(e) =>
            setDateRange({ ...dateRange, end: e.target.value })
          }
        />
        <button onClick={fetchAnalytics}>Refresh</button>
      </div>

      <div className="metrics-overview">
        <h2>Overall Metrics</h2>
        {metrics && (
          <div className="metrics-grid">
            <div className="metric-card">
              <h3>Total Views</h3>
              <p className="metric-value">{metrics.totalViews.toLocaleString()}</p>
            </div>
            <div className="metric-card">
              <h3>Total Clicks</h3>
              <p className="metric-value">{metrics.totalClicks.toLocaleString()}</p>
            </div>
            <div className="metric-card">
              <h3>Conversions</h3>
              <p className="metric-value">{metrics.totalConversions.toLocaleString()}</p>
            </div>
            <div className="metric-card">
              <h3>Click-Through Rate</h3>
              <p className="metric-value">{metrics.ctr.toFixed(2)}%</p>
            </div>
            <div className="metric-card">
              <h3>Conversion Rate</h3>
              <p className="metric-value">{metrics.conversionRate.toFixed(2)}%</p>
            </div>
            <div className="metric-card">
              <h3>Avg Time Spent</h3>
              <p className="metric-value">{Math.round(metrics.avgTimeSpent)}s</p>
            </div>
          </div>
        )}
      </div>

      <div className="coverage-section">
        <h2>Personalization Coverage</h2>
        {coverage && (
          <div className="coverage-grid">
            <div className="coverage-card">
              <h3>Total Users</h3>
              <p className="metric-value">{coverage.totalUsers.toLocaleString()}</p>
            </div>
            <div className="coverage-card">
              <h3>Personalized Users</h3>
              <p className="metric-value">
                {coverage.personalizedUsers.toLocaleString()}
              </p>
            </div>
            <div className="coverage-card">
              <h3>Coverage</h3>
              <p className="metric-value">
                {coverage.coveragePercentage.toFixed(1)}%
              </p>
              <div className="progress-bar">
                <div
                  className="progress-fill"
                  style={{ width: `${coverage.coveragePercentage}%` }}
                ></div>
              </div>
            </div>
            <div className="coverage-card">
              <h3>Avg Segments per User</h3>
              <p className="metric-value">
                {coverage.avgSegmentsPerUser.toFixed(1)}
              </p>
            </div>
            <div className="coverage-card">
              <h3>Avg Rules Applied</h3>
              <p className="metric-value">
                {coverage.avgRulesApplied.toFixed(1)}
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="rule-performance-section">
        <h2>Rule Performance</h2>
        {rulePerformance.length > 0 ? (
          <table className="performance-table">
            <thead>
              <tr>
                <th>Rule Name</th>
                <th>Applications</th>
                <th>Views</th>
                <th>Clicks</th>
                <th>CTR</th>
                <th>Conversions</th>
                <th>Conv. Rate</th>
                <th>Effectiveness</th>
              </tr>
            </thead>
            <tbody>
              {rulePerformance.map((rule) => (
                <tr key={rule.ruleId}>
                  <td>{rule.ruleName}</td>
                  <td>{rule.applicationsCount.toLocaleString()}</td>
                  <td>{rule.metrics.totalViews.toLocaleString()}</td>
                  <td>{rule.metrics.totalClicks.toLocaleString()}</td>
                  <td>{rule.metrics.ctr.toFixed(2)}%</td>
                  <td>{rule.metrics.totalConversions.toLocaleString()}</td>
                  <td>{rule.metrics.conversionRate.toFixed(2)}%</td>
                  <td>
                    <div className="effectiveness-score">
                      <span>{rule.effectivenessScore}</span>
                      <div className="score-bar">
                        <div
                          className="score-fill"
                          style={{ width: `${rule.effectivenessScore}%` }}
                        ></div>
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>No rule performance data available</p>
        )}
      </div>
    </div>
  );
};

export default AnalyticsDashboard;

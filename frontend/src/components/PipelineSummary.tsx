import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/Card';
import { DollarSign, TrendingUp, Users, Activity } from 'lucide-react';
import { formatCurrency } from '../utils/formatters';
import axios from 'axios';

interface PipelineStats {
  total_deals: number;
  total_pipeline_value: number;
  weighted_pipeline_value: number;
  average_probability: number;
  average_days_in_stage: number;
}

export const PipelineSummary: React.FC = () => {
  const [stats, setStats] = useState<PipelineStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPipelineSummary();
  }, []);

  const fetchPipelineSummary = async () => {
    try {
      const response = await axios.get<{
  success: boolean;
  data: PipelineStats}>(
'/api/v1/crm/pipeline/summary'
      );
        setStats(response.data.data);
    } catch (error) {
   console.error('Error fetching pipeline summary:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading ||!stats) {
    return <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">Loading...</div>;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
       <CardTitle className="text-sm font-medium">Total Pipeline Value</CardTitle>
          <DollarSign className="h-4 w-4 text-muted-foreground" />
     </CardHeader>
     <CardContent>
   <div className="text-2xl font-bold">{formatCurrency(stats.total_pipeline_value)}</div>
       <p className="text-xs text-muted-foreground">
          Across {stats.total_deals} deals
     </p>
    </CardContent>
     </Card>

      <Card>
  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
    <CardTitle className="text-sm font-medium">Weighted Forecast</CardTitle>
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
</CardHeader>
        <CardContent>
      <div className="text-2xl font-bold">{formatCurrency(stats.weighted_pipeline_value)}</div>
          <p className="text-xs text-muted-foreground">
  {stats.average_probability.toFixed(0)}% avg probability
          </p>
        </CardContent>
      </Card>

   <Card>
     <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Avg Days in Stage</CardTitle>
          <Activity className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
 <div className="text-2xl font-bold">{stats.average_days_in_stage.toFixed(0)}</div>
        </CardContent>
    </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Conversion Rate</CardTitle>
   <Users className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
 <div className="text-2xl font-bold">24%</div>
          <p className="text-xs text-muted-foreground">
   Last 30 days
     </p>
     </CardContent>
   </Card>
    </div>
  );
};
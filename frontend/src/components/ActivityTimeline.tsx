import React, { useState, useEffect } from 'react';
import { formatRelativeDate } from '../utils/formatters';
import { Activity, User, Phone, Mail, Calendar, FileText } from 'lucide-react';
import axios from 'axios';

interface Activity {
  activity_id: string;
  deal_id: string;
  activity_type: 'call' | 'meeting' | 'email' | 'task' | 'note';
  title: string;
  description?: string;
  activity_date: string;
  created_at: string;
  deal_title?: string;
  first_name?: string;
  last_name?: string;
}

const activityIcons = {
  call: Phone,
  meeting: Calendar,
  email: Mail,
  task: FileText,
  note: FileText
};

const activityColors = {
  call: 'bg-blue-100 text-blue-600',
  meeting: 'bg-green-100 text-green-600',
  email: 'bg-purple-100 text-purple-600',
  task: 'bg-yellow-100 text-yellow-600',
  note: 'bg-gray-100 text-gray-600'
};

export const ActivityTimeline: React.FC = () => {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRecentActivities();
  }, []);

  const fetchRecentActivities = async () => {
    try {
      // Get recent activities from all deals
      const dealsResponse = await axios.get<{ success: boolean; data: any[] }>('/api/v1/crm/deals?limit=10');
      const deals = dealsResponse.data.data;
      
      const allActivities: Activity[] = [];
      
      for (const deal of deals) {
        try {
          const activitiesResponse = await axios.get<{ success: boolean; data: any[] }>(
            `/api/v1/crm/deals/${deal.deal_id}/activities`
          );
          
          const dealActivities = activitiesResponse.data.data.map(activity => ({
            ...activity,
            deal_title: deal.title
          }));
          
          allActivities.push(...dealActivities);
        } catch (error) {
          console.error(`Error fetching activities for deal ${deal.deal_id}:`, error);
        }
      }
      
      // Sort by date and take top 20
      allActivities.sort((a, b) => 
        new Date(b.activity_date).getTime() - new Date(a.activity_date).getTime()
      );
      
      setActivities(allActivities.slice(0, 20));
      setLoading(false);
    } catch (error) {
      console.error('Error fetching activities:', error);
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="p-8">Loading activities...</div>;
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Recent Activities</h3>
      
      <div className="relative">
        <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-gray-200"></div>
        
        <div className="space-y-6">
          {activities.map((activity) => {
            const IconComponent = activityIcons[activity.activity_type] || Activity;
            
            return (
              <div key={activity.activity_id} className="relative flex items-start space-x-4">
                <div className={`relative z-10 inline-flex h-16 w-16 items-center justify-center rounded-full ${activityColors[activity.activity_type]}`}>
                  <IconComponent className="h-6 w-6" />
                </div>
                
                <div className="flex-1 bg-white rounded-lg shadow-sm border p-4 hover:shadow-md transition-shadow">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h4 className="font-semibold text-sm text-gray-900">
                        {activity.title}
                      </h4>
                      {activity.deal_title && (
                        <p className="text-xs text-blue-600 hover:underline">
                          {activity.deal_title}
                        </p>
                      )}
                    </div>
                    <span className="text-xs text-gray-500">
                      {formatRelativeDate(activity.activity_date)}
                    </span>
                  </div>
                  
                  {activity.description && (
                    <p className="text-sm text-gray-600 mb-2">
                      {activity.description}
                    </p>
                  )}
                  
                  <div className="flex items-center justify-between pt-2 border-t">
                    <div className="flex items-center space-x-2">
                      <div className="w-6 h-6 bg-gray-300 rounded-full" />
                      {activity.first_name && (
                        <span className="text-xs text-gray-600">
                          {activity.first_name} {activity.last_name?.charAt(0)}.
                        </span>
                      )}
                    </div>
                    <span className="text-xs px-2 py-1 bg-gray-100 rounded-full text-gray-600 uppercase">
                      {activity.activity_type}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      
      {activities.length === 0 && (
        <div className="text-center py-8 text-gray-500">
          No activities found
        </div>
      )}
    </div>
  );
};
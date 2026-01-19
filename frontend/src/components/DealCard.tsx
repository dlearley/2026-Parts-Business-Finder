import React from 'react';
import { Deal } from '../types';
import { formatCurrency, formatRelativeDate, formatHealthScore, getHealthScoreColor } from '../utils/formatters';

interface DealCardProps {
  deal: Deal;
  index: number;
}

export const DealCard: React.FC<DealCardProps> = ({ deal, index }) => {
  const getProbabilityColor = (probability: number) => {
    if (probability >= 75) return 'bg-green-100 text-green-800';
    if (probability >= 50) return 'bg-yellow-100 text-yellow-800';
    if (probability >= 25) return 'bg-orange-100 text-orange-800';
    return 'bg-red-100 text-red-800';
  };

  const getStageProgress = (stageOrder: number) => {
    return Math.min(100, (stageOrder / 6) * 100);
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border p-4 mb-3 hover:shadow-md transition-shadow cursor-pointer">
      <div className="flex justify-between items-start mb-3">
        <h4 className="font-semibold text-sm text-gray-900 flex-1">{deal.title}</h4>
        <span className={`text-xs px-2 py-1 rounded-full ${getProbabilityColor(deal.probability)}`}>
          {deal.probability}%
        </span>
      </div>

      <div className="space-y-2 mb-3">
        <div className="flex justify-between text-xs">
          <span className="text-gray-500">Value</span>
          <span className="font-medium">{formatCurrency(deal.amount_quoted)}</span>
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-gray-500">Expected Close</span>
          <span className="font-medium">{formatRelativeDate(deal.expected_close_date)}</span>
        </div>
      </div>

      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center space-x-2">
          <div className="w-16 bg-gray-200 rounded-full h-1">
            <div 
              className="bg-blue-600 h-1 rounded-full transition-all duration-300"
              style={{ width: `${getStageProgress(deal.days_in_stage)}%` }}
            />
          </div>
          <span className="text-xs text-gray-500">{deal.days_in_stage}d</span>
        </div>
        {deal.health_score > 0 && (
          <span className={`text-xs font-medium ${getHealthScoreColor(deal.health_score)}`}>
            {formatHealthScore(deal.health_score)}
          </span>
        )}
      </div>

      <div className="flex items-center justify-between pt-2 border-t">
        <div className="flex items-center space-x-1">
          <div className="w-6 h-6 bg-gray-300 rounded-full" />
          <span className="text-xs text-gray-600">
            {deal.owner_first_name} {deal.owner_last_name?.charAt(0)}.
          </span>
        </div>
        {deal.deal_type && (
          <span className="text-xs px-2 py-1 bg-gray-100 rounded-full text-gray-600">
            {deal.deal_type}
          </span>
        )}
      </div>
    </div>
  );
};
import React, { useState, useEffect } from 'react';
import { Deal } from '../types';
import { formatCurrency, formatDate, formatProbability } from '../utils/formatters';
import axios from 'axios';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/Table';

export const DealList: React.FC = () => {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDeals();
  }, []);

  const fetchDeals = async () => {
    try {
      const response = await axios.get<{ success: boolean; data: Deal[] }>('/api/v1/crm/deals');
      setDeals(response.data.data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching deals:', error);
      setLoading(false);
    }
  };

  if (loading) {
    return <div>Loading deals...</div>;
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Title</TableHead>
            <TableHead>Stage</TableHead>
            <TableHead>Owner</TableHead>
            <TableHead>Amount</TableHead>
            <TableHead>Probability</TableHead>
            <TableHead>Expected Close</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {deals.map((deal) => (
            <TableRow key={deal.deal_id} className="hover:bg-gray-50 cursor-pointer">
              <TableCell className="font-medium">{deal.title}</TableCell>
              <TableCell>{deal.stage_name}</TableCell>
              <TableCell>
                {deal.owner_first_name} {deal.owner_last_name}
              </TableCell>
              <TableCell>{formatCurrency(deal.amount_quoted)}</TableCell>
              <TableCell>{formatProbability(deal.probability)}</TableCell>
              <TableCell>{formatDate(deal.expected_close_date)}</TableCell>
              <TableCell>
                <span className={`px-2 py-1 text-xs rounded-full ${
                  deal.status === 'won' ? 'bg-green-100 text-green-800' :
                  deal.status === 'lost' ? 'bg-red-100 text-red-800' :
                  'bg-blue-100 text-blue-800'
                }`}>
                  {deal.status}
                </span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};
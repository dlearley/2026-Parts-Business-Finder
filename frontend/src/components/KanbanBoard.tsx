import React, { useState, useEffect } from 'react';
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';
import { DealCard } from './DealCard';
import { Deal, DealStage } from '../types';
import axios from 'axios';

export const KanbanBoard: React.FC = () => {
  const [stages, setStages] = useState<DealStage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPipeline();
  }, []);

  const fetchPipeline = async () => {
    try {
      const response = await axios.get<{
        success: boolean;
        data: DealStage[]
      }>('/api/v1/crm/pipeline/kanban');
      setStages(response.data.data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching pipeline:', error);
      setLoading(false);
    }
  };

  const onDragEnd = (result: any) => {
    if (!result.destination) return;

    const { source, destination } = result;
    if (source.droppableId === destination.droppableId) {
      return; // Same stage, no need to update
    }

    // In a real app, we would update the deal stage here
    console.log('Moving deal from', source.droppableId, 'to', destination.droppableId);
  };

  if (loading) {
    return <div className="p-8">Loading pipeline...</div>;
  }

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <div className="flex gap-4 overflow-x-auto pb-4">
        {stages.map((stage) => (
          <div
            key={stage.stage_id}
            className="flex-1 min-w-0"
          >
            <div
              className="rounded-lg border mb-4"
              style={{ backgroundColor: stage.color + '20' }}
            >
              <div className="p-4 border-b">
                <h3 className="font-semibold text-sm">{stage.stage_name}</h3>
                <div className="flex justify-between text-sm text-gray-600">
                  <span>{stage.deals_count || 0} deals</span>
                  <span>${(stage.total_value || 0).toLocaleString()}</span>
                </div>
              </div>
            </div>

            <Droppable droppableId={stage.stage_id}>
              {(provided) => (
                <div
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  className="space-y-3"
                >
                  {/* Deals would be rendered here */}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </div>
        ))}
      </div>
    </DragDropContext>
  );
};
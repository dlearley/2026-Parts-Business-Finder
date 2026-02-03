import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useUserVehicles } from '../user-profile/hooks/useUserVehicles';
import VehicleCard from '../user-profile/components/VehicleCard';
import AddVehicleForm from '../user-profile/components/AddVehicleForm';
import { Button } from '../user-profile/components/ui/button';
import { Plus, Settings, Trash2 } from 'lucide-react';

const VehiclesPage = () => {
  const navigate = useNavigate();
  const { vehicles, isLoading, error, addVehicle, updateVehicle, deleteVehicle, setPrimaryVehicle } = useUserVehicles();
  const [isAddFormOpen, setIsAddFormOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);

  const handleAddVehicle = async (vehicleData) => {
    try {
      await addVehicle(vehicleData);
      setIsAddFormOpen(false);
    } catch (error) {
      console.error('Error adding vehicle:', error);
    }
  };

  const handleUpdateVehicle = async (vehicleId, vehicleData) => {
    try {
      await updateVehicle(vehicleId, vehicleData);
      setEditingVehicle(null);
    } catch (error) {
      console.error('Error updating vehicle:', error);
    }
  };

  const handleDeleteVehicle = async (vehicleId) => {
    if (window.confirm('Are you sure you want to delete this vehicle?')) {
      try {
        await deleteVehicle(vehicleId);
      } catch (error) {
        console.error('Error deleting vehicle:', error);
      }
    }
  };

  const handleSetPrimary = async (vehicleId) => {
    try {
      await setPrimaryVehicle(vehicleId);
    } catch (error) {
      console.error('Error setting primary vehicle:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative" role="alert">
          <strong className="font-bold">Error!</strong>
          <span className="block sm:inline"> Failed to load vehicles.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold">Your Vehicles</h1>
          <Button onClick={() => setIsAddFormOpen(true)}>
            <Plus className="mr-2 h-4 w-4" /> Add Vehicle
          </Button>
        </div>

        {vehicles && vehicles.length > 0 ? (
          <div className="space-y-4">
            {vehicles.map((vehicle) => (
              <div key={vehicle.id} className="border rounded-lg p-4 bg-white">
                <VehicleCard 
                  vehicle={vehicle} 
                  showActions
                  onEdit={() => setEditingVehicle(vehicle)}
                  onDelete={() => handleDeleteVehicle(vehicle.id)}
                  onSetPrimary={() => handleSetPrimary(vehicle.id)}
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-gray-500 mb-4">No vehicles added yet</p>
            <Button onClick={() => setIsAddFormOpen(true)}>
              <Plus className="mr-2 h-4 w-4" /> Add Your First Vehicle
            </Button>
          </div>
        )}

        <AddVehicleForm
          isOpen={isAddFormOpen}
          onClose={() => {
            setIsAddFormOpen(false);
            setEditingVehicle(null);
          }}
          onSubmit={handleAddVehicle}
          vehicle={editingVehicle}
        />
      </div>
    </div>
  );
};

export default VehiclesPage;
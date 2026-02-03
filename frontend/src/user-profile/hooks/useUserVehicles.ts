import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getUserVehicles,
  addVehicle,
  updateVehicle,
  deleteVehicle,
  setPrimaryVehicle
} from '../services/vehicleService';

export function useUserVehicles() {
  const queryClient = useQueryClient();
  
  const { data: vehicles, isLoading, error } = useQuery({
    queryKey: ['userVehicles'],
    queryFn: getUserVehicles,
    retry: 1
  });

  const { mutate: addVehicleMutation } = useMutation({
    mutationFn: addVehicle,
    onSuccess: (newVehicle) => {
      queryClient.setQueryData(['userVehicles'], (oldVehicles: any[]) => [
        ...(oldVehicles || []),
        newVehicle
      ]);
    },
    onError: (error) => {
      console.error('Error adding vehicle:', error);
    }
  });

  const { mutate: updateVehicleMutation } = useMutation({
    mutationFn: ({ vehicleId, vehicleData }: { vehicleId: string; vehicleData: any }) => 
      updateVehicle(vehicleId, vehicleData),
    onSuccess: (updatedVehicle) => {
      queryClient.setQueryData(['userVehicles'], (oldVehicles: any[]) => 
        oldVehicles?.map(v => v.id === updatedVehicle.id ? updatedVehicle : v)
      );
    },
    onError: (error) => {
      console.error('Error updating vehicle:', error);
    }
  });

  const { mutate: deleteVehicleMutation } = useMutation({
    mutationFn: deleteVehicle,
    onSuccess: (_, vehicleId) => {
      queryClient.setQueryData(['userVehicles'], (oldVehicles: any[]) => 
        oldVehicles?.filter(v => v.id !== vehicleId)
      );
    },
    onError: (error) => {
      console.error('Error deleting vehicle:', error);
    }
  });

  const { mutate: setPrimaryVehicleMutation } = useMutation({
    mutationFn: setPrimaryVehicle,
    onSuccess: (updatedVehicle) => {
      queryClient.setQueryData(['userVehicles'], (oldVehicles: any[]) => 
        oldVehicles?.map(v => v.id === updatedVehicle.id ? updatedVehicle : { ...v, is_primary: false })
      );
    },
    onError: (error) => {
      console.error('Error setting primary vehicle:', error);
    }
  });

  return {
    vehicles,
    isLoading,
    error,
    addVehicle: addVehicleMutation,
    updateVehicle: updateVehicleMutation,
    deleteVehicle: deleteVehicleMutation,
    setPrimaryVehicle: setPrimaryVehicleMutation
  };
}
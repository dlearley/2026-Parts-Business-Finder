import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

export async function getUserVehicles() {
  try {
    const response = await axios.get(`${API_BASE_URL}/users/me/vehicles`);
    return response.data;
  } catch (error) {
    console.error('Error fetching user vehicles:', error);
    throw error;
  }
}

export async function addVehicle(data: any) {
  try {
    const response = await axios.post(`${API_BASE_URL}/users/me/vehicles`, data);
    return response.data;
  } catch (error) {
    console.error('Error adding vehicle:', error);
    throw error;
  }
}

export async function updateVehicle(vehicleId: string, data: any) {
  try {
    const response = await axios.put(`${API_BASE_URL}/users/me/vehicles/${vehicleId}`, data);
    return response.data;
  } catch (error) {
    console.error('Error updating vehicle:', error);
    throw error;
  }
}

export async function deleteVehicle(vehicleId: string) {
  try {
    const response = await axios.delete(`${API_BASE_URL}/users/me/vehicles/${vehicleId}`);
    return response.data;
  } catch (error) {
    console.error('Error deleting vehicle:', error);
    throw error;
  }
}

export async function setPrimaryVehicle(vehicleId: string) {
  try {
    const response = await axios.post(`${API_BASE_URL}/users/me/vehicles/${vehicleId}/set-primary`);
    return response.data;
  } catch (error) {
    console.error('Error setting primary vehicle:', error);
    throw error;
  }
}
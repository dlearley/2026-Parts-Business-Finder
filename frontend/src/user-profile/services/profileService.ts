import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

export async function getUserProfile() {
  try {
    const response = await axios.get(`${API_BASE_URL}/users/me`);
    return response.data;
  } catch (error) {
    console.error('Error fetching user profile:', error);
    throw error;
  }
}

export async function updateUserProfile(data: any) {
  try {
    const response = await axios.put(`${API_BASE_URL}/users/me`, data);
    return response.data;
  } catch (error) {
    console.error('Error updating user profile:', error);
    throw error;
  }
}
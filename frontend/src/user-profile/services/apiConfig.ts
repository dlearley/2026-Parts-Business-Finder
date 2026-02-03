export const API_BASE_URL = process.env.NODE_ENV === 'development'
  ? 'http://localhost:3001/api/v1'
  : '/api/v1';

// Mock user ID for development
if (process.env.NODE_ENV === 'development') {
  localStorage.setItem('mockUserId', '123e4567-e89b-12d3-a456-426614174000');
}
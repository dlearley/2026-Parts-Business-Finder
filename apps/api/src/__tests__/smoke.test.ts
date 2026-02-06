import axios from 'axios';

const API_URL = process.env.API_URL || 'http://localhost:3000';

describe('Smoke Tests', () => {
  it('should return 200 for health live endpoint', async () => {
    const response = await axios.get(`${API_URL}/health/live`);
    expect(response.status).toBe(200);
  });

  it('should return 200 for health ready endpoint', async () => {
    const response = await axios.get(`${API_URL}/health/ready`);
    expect(response.status).toBe(200);
    expect(response.data.status).toBe('ready');
  });

  it('should return 200 for main health endpoint', async () => {
    const response = await axios.get(`${API_URL}/health`);
    expect(response.status).toBe(200);
  });

  it('should be able to search parts', async () => {
    const response = await axios.post(`${API_URL}/api/parts/search`, {
      query: 'test'
    });
    expect(response.status).toBe(200);
    expect(Array.isArray(response.data)).toBe(true);
  });
});

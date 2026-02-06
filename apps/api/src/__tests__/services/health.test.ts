import { HealthService } from '../../services/health.service';

describe('Health Service', () => {
  it('should return health status', async () => {
    const health = await HealthService.getHealth();
    expect(health).toHaveProperty('status');
    expect(health).toHaveProperty('components');
    expect(health.components).toHaveProperty('database');
    expect(health.components).toHaveProperty('redis');
  });
});

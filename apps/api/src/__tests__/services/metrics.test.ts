import { register } from '../../services/metrics.service';

describe('Metrics Service', () => {
  it('should have metrics registered', async () => {
    const metrics = await register.metrics();
    expect(metrics).toContain('http_requests_total');
    expect(metrics).toContain('http_request_duration_seconds');
  });
});

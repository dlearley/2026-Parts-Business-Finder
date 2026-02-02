import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { dashboardService } from './dashboardService';
import { db } from '../db/postgres';
import { redis } from '../db/redis';

vi.mock('../db/postgres');
vi.mock('../db/redis');

describe('DashboardService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('list', () => {
    it('should return cached dashboards if available', async () => {
      const mockDashboards = [
        { id: '1', name: 'Test Dashboard', dashboard_type: 'executive' }
      ];

      vi.mocked(redis.get).mockResolvedValue(mockDashboards);

      const result = await dashboardService.list('user-1');

      expect(result).toEqual(mockDashboards);
      expect(redis.get).toHaveBeenCalledWith('dashboard:list:user-1');
      expect(db.query).not.toHaveBeenCalled();
    });

    it('should query database if cache miss', async () => {
      const mockDashboards = [
        { id: '1', name: 'Test Dashboard', dashboard_type: 'executive' }
      ];

      vi.mocked(redis.get).mockResolvedValue(null);
      vi.mocked(db.query).mockResolvedValue({ rows: mockDashboards } as any);

      const result = await dashboardService.list('user-1');

      expect(result).toEqual(mockDashboards);
      expect(db.query).toHaveBeenCalled();
      expect(redis.set).toHaveBeenCalledWith('dashboard:list:user-1', mockDashboards, 300);
    });
  });

  describe('create', () => {
    it('should create a new dashboard', async () => {
      const input = {
        name: 'New Dashboard',
        dashboard_type: 'executive',
        owner_id: 'user-1',
      };

      const mockDashboard = {
        id: '123',
        ...input,
        created_at: new Date(),
        updated_at: new Date(),
      };

      vi.mocked(db.query).mockResolvedValue({ rows: [mockDashboard] } as any);

      const result = await dashboardService.create(input);

      expect(result).toEqual(mockDashboard);
      expect(db.query).toHaveBeenCalled();
      expect(redis.del).toHaveBeenCalledWith('dashboard:list:user-1');
    });
  });

  describe('checkAccess', () => {
    it('should allow access to dashboard owner', async () => {
      vi.mocked(db.query).mockResolvedValue({
        rows: [{ permission: 'edit' }]
      } as any);

      await expect(
        (dashboardService as any).checkAccess('dashboard-1', 'user-1', 'edit')
      ).resolves.not.toThrow();
    });

    it('should deny access if user has no permission', async () => {
      vi.mocked(db.query).mockResolvedValue({ rows: [] } as any);

      await expect(
        (dashboardService as any).checkAccess('dashboard-1', 'user-2', 'view')
      ).rejects.toThrow('Dashboard not found or access denied');
    });
  });
});

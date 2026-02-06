import { Request, Response } from 'express';
import { HealthService } from '../services/health.service';

export class HealthController {
  static async getLive(req: Request, res: Response) {
    res.status(200).json({ status: 'live' });
  }

  static async getReady(req: Request, res: Response) {
    const health = await HealthService.getHealth();
    if (health.status === 'ok') {
      res.status(200).json(health);
    } else {
      res.status(503).json(health);
    }
  }

  static async getFull(req: Request, res: Response) {
    const health = await HealthService.getHealth();
    res.status(health.status === 'ok' ? 200 : 503).json({
      ...health,
      system: {
        memory: process.memoryUsage(),
        uptime: process.uptime(),
      }
    });
  }
}

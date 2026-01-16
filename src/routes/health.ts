import { Router } from 'express';
import { HealthController } from '../controllers/health.controller.js';

/**
 * Health Check Routes
 */
const router = Router();
const healthController = new HealthController();

router.get('/', (req, res) => healthController.getHealth(req, res));
router.get('/live', (req, res) => healthController.getHealthLive(req, res));
router.get('/ready', (req, res) => healthController.getHealthReady(req, res));

export default router;
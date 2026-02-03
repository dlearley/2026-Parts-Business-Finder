import express from 'express';
import vehicleController from '../controllers/vehicleController';
import { body, param } from 'express-validator';
import authenticate from '../middleware/authenticate';

const router = express.Router();

// All vehicle routes require authentication
router.use(authenticate);

// Vehicle routes
router.get('/', vehicleController.getVehicles);
router.get('/:vehicleId', [
  param('vehicleId').isUUID()
], vehicleController.getVehicle);
router.post('/', [
  body('name').isString().trim().notEmpty(),
  body('year').isInt({ min: 1900, max: new Date().getFullYear() + 1 }),
  body('make').isString().trim().notEmpty(),
  body('model').isString().trim().notEmpty(),
  body('trim').optional().isString().trim(),
  body('body_type').optional().isString().trim(),
  body('engine_type').optional().isString().trim(),
  body('vin').optional().isString().trim(),
  body('license_plate').optional().isString().trim(),
  body('color').optional().isString().trim(),
  body('mileage').isInt({ min: 0 }),
  body('is_primary').optional().isBoolean()
], vehicleController.addVehicle);
router.put('/:vehicleId', [
  param('vehicleId').isUUID(),
  body('name').optional().isString().trim(),
  body('year').optional().isInt({ min: 1900, max: new Date().getFullYear() + 1 }),
  body('make').optional().isString().trim(),
  body('model').optional().isString().trim(),
  body('trim').optional().isString().trim(),
  body('body_type').optional().isString().trim(),
  body('engine_type').optional().isString().trim(),
  body('vin').optional().isString().trim(),
  body('license_plate').optional().isString().trim(),
  body('color').optional().isString().trim(),
  body('mileage').optional().isInt({ min: 0 }),
  body('is_primary').optional().isBoolean()
], vehicleController.updateVehicle);
router.delete('/:vehicleId', [
  param('vehicleId').isUUID()
], vehicleController.deleteVehicle);
router.post('/:vehicleId/set-primary', [
  param('vehicleId').isUUID()
], vehicleController.setPrimaryVehicle);
router.get('/:vehicleId/compatible-parts', [
  param('vehicleId').isUUID()
], vehicleController.getCompatibleParts);
router.post('/:vehicleId/sync-compatible-parts', [
  param('vehicleId').isUUID()
], vehicleController.syncCompatibleParts);

export default router;
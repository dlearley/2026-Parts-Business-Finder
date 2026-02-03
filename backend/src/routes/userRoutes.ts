import express from 'express';
import userController from '../controllers/userController';
import { body, param } from 'express-validator';
import authenticate from '../middleware/authenticate';

const router = express.Router();

// All user routes require authentication
router.use(authenticate);

// Profile routes
router.get('/me', userController.getProfile);
router.put('/me', [
  body('first_name').optional().isString().trim(),
  body('last_name').optional().isString().trim(),
  body('phone').optional().isString().trim(),
  body('language').optional().isIn(['en', 'es', 'fr']),
  body('timezone').optional().isString().trim(),
  body('currency').optional().isIn(['USD', 'EUR', 'GBP', 'CAD'])
], userController.updateProfile);

// Address routes
router.get('/me/addresses', userController.getAddresses);
router.post('/me/addresses', [
  body('address_type').isString().trim().notEmpty(),
  body('street').isString().trim().notEmpty(),
  body('city').isString().trim().notEmpty(),
  body('state').isString().trim().notEmpty(),
  body('zipcode').isString().trim().notEmpty(),
  body('country').isString().trim().notEmpty(),
  body('is_primary').optional().isBoolean()
], userController.addAddress);
router.put('/me/addresses/:addressId', [
  param('addressId').isUUID(),
  body('address_type').optional().isString().trim(),
  body('street').optional().isString().trim(),
  body('city').optional().isString().trim(),
  body('state').optional().isString().trim(),
  body('zipcode').optional().isString().trim(),
  body('country').optional().isString().trim(),
  body('is_primary').optional().isBoolean()
], userController.updateAddress);
router.delete('/me/addresses/:addressId', [
  param('addressId').isUUID()
], userController.deleteAddress);
router.post('/me/addresses/:addressId/set-primary', [
  param('addressId').isUUID()
], userController.setPrimaryAddress);

export default router;
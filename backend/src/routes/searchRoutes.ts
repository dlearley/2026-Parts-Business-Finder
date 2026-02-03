import express from 'express';
import { body, param } from 'express-validator';
import authenticate from '../middleware/authenticate';

const router = express.Router();

// All search routes require authentication
router.use(authenticate);

// Saved searches routes
router.get('/', (req, res) => {
  res.json([]); // TODO: Implement
});

router.post('/', [
  body('name').isString().trim().notEmpty(),
  body('query').isString().trim().notEmpty(),
  body('filters').optional().isObject(),
  body('notify_on_new_results').optional().isBoolean(),
  body('notify_on_price_drop').optional().isBoolean(),
  body('notification_email').optional().isEmail()
], (req, res) => {
  res.status(201).json({}); // TODO: Implement
});

router.get('/:searchId', [
  param('searchId').isUUID()
], (req, res) => {
  res.json({}); // TODO: Implement
});

router.put('/:searchId', [
  param('searchId').isUUID(),
  body('name').optional().isString().trim(),
  body('query').optional().isString().trim(),
  body('filters').optional().isObject(),
  body('notify_on_new_results').optional().isBoolean(),
  body('notify_on_price_drop').optional().isBoolean(),
  body('notification_email').optional().isEmail()
], (req, res) => {
  res.json({}); // TODO: Implement
});

router.delete('/:searchId', [
  param('searchId').isUUID()
], (req, res) => {
  res.json({}); // TODO: Implement
});

router.post('/:searchId/execute', [
  param('searchId').isUUID()
], (req, res) => {
  res.json({}); // TODO: Implement
});

export default router;
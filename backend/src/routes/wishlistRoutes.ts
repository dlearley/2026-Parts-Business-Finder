import express from 'express';
import { body, param } from 'express-validator';
import authenticate from '../middleware/authenticate';

const router = express.Router();

// All wishlist routes require authentication
router.use(authenticate);

// Wishlists routes
router.get('/', (req, res) => {
  res.json([]); // TODO: Implement
});

router.post('/', [
  body('name').isString().trim().notEmpty(),
  body('description').optional().isString().trim(),
  body('is_public').optional().isBoolean()
], (req, res) => {
  res.status(201).json({}); // TODO: Implement
});

router.get('/:wishlistId', [
  param('wishlistId').isUUID()
], (req, res) => {
  res.json({}); // TODO: Implement
});

router.put('/:wishlistId', [
  param('wishlistId').isUUID(),
  body('name').optional().isString().trim(),
  body('description').optional().isString().trim(),
  body('is_public').optional().isBoolean()
], (req, res) => {
  res.json({}); // TODO: Implement
});

router.delete('/:wishlistId', [
  param('wishlistId').isUUID()
], (req, res) => {
  res.json({}); // TODO: Implement
});

router.post('/:wishlistId/items', [
  param('wishlistId').isUUID(),
  body('part_id').isString().trim().notEmpty(),
  body('priority').optional().isString().trim(),
  body('notes').optional().isString().trim(),
  body('target_price').optional().isNumeric(),
  body('quantity_needed').optional().isInt()
], (req, res) => {
  res.status(201).json({}); // TODO: Implement
});

router.delete('/:wishlistId/items/:itemId', [
  param('wishlistId').isUUID(),
  param('itemId').isUUID()
], (req, res) => {
  res.json({}); // TODO: Implement
});

export default router;
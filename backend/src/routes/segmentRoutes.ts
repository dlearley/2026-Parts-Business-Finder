import express from 'express';
import authenticate from '../middleware/authenticate';

const router = express.Router();

// All segment routes require authentication
router.use(authenticate);

// Segment routes
router.get('/', (req, res) => {
  res.json({}); // TODO: Implement
});

export default router;
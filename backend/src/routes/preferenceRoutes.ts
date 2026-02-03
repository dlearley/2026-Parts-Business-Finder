import express from 'express';
import preferenceController from '../controllers/preferenceController';
import { body } from 'express-validator';
import authenticate from '../middleware/authenticate';

const router = express.Router();

// All preference routes require authentication
router.use(authenticate);

// Preference routes
router.get('/', preferenceController.getPreferences);
router.put('/', [
  body('preferred_vendors').optional().isArray(),
  body('preferred_categories').optional().isArray(),
  body('preferred_brands').optional().isArray(),
  body('preferred_price_min').optional().isNumeric(),
  body('preferred_price_max').optional().isNumeric(),
  body('oem_vs_aftermarket').optional().isIn(['oem_only', 'aftermarket_only', 'no_preference']),
  body('sort_by_default').optional().isIn(['relevance', 'price_asc', 'price_desc', 'rating', 'new']),
  body('search_refinement_style').optional().isIn(['simple', 'advanced']),
  body('personalization_enabled').optional().isBoolean(),
  body('personalization_level').optional().isIn(['low', 'medium', 'high']),
  body('data_sharing_consent').optional().isBoolean(),
  body('analytics_tracking').optional().isBoolean(),
  body('marketing_emails').optional().isBoolean(),
  body('preferred_contact_method').optional().isIn(['email', 'phone', 'sms']),
  body('communication_frequency').optional().isIn(['daily', 'weekly', 'monthly', 'never'])
], preferenceController.updatePreferences);

// Consent routes
router.get('/consents', preferenceController.getConsentSettings);
router.put('/consents', [
  body('data_sharing_consent').optional().isBoolean(),
  body('analytics_tracking').optional().isBoolean(),
  body('marketing_emails').optional().isBoolean()
], preferenceController.updateConsentSettings);

// Reset preferences
router.post('/reset', preferenceController.resetPreferences);

export default router;
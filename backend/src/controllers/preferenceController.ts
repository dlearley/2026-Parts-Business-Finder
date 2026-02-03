import { Request, Response } from 'express';
import preferenceService from '../services/preferenceService';
import { validationResult } from 'express-validator';

class PreferenceController {
  async getPreferences(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const preferences = await preferenceService.getUserPreferences(userId);
      
      if (!preferences) {
        // Return default preferences if none exist
        return res.json({
          personalization_enabled: true,
          personalization_level: 'medium',
          data_sharing_consent: true,
          analytics_tracking: true,
          marketing_emails: true,
          sort_by_default: 'relevance',
          search_refinement_style: 'simple',
          communication_frequency: 'weekly'
        });
      }

      res.json(preferences);
    } catch (error) {
      console.error('Error getting user preferences:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async updatePreferences(req: Request, res: Response) {
    try {
      const errors = validationResult(req);
      
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const preferenceData = req.body;
      const preferences = await preferenceService.updateUserPreferences(userId, preferenceData);

      res.json(preferences);
    } catch (error) {
      console.error('Error updating user preferences:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getConsentSettings(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const consents = await preferenceService.getConsentSettings(userId);
      res.json(consents);
    } catch (error) {
      console.error('Error getting consent settings:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async updateConsentSettings(req: Request, res: Response) {
    try {
      const errors = validationResult(req);
      
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const consentData = req.body;
      const preferences = await preferenceService.updateConsentSettings(userId, consentData);

      res.json(preferences);
    } catch (error) {
      console.error('Error updating consent settings:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async resetPreferences(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const preferences = await preferenceService.resetPreferencesToDefaults(userId);
      res.json(preferences);
    } catch (error) {
      console.error('Error resetting preferences:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
}

export default new PreferenceController();
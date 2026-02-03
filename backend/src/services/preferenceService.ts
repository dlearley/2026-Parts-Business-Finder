import UserPreference from '../models/UserPreference';
import UserProfile from '../models/UserProfile';
import redis from '../config/redis';

class PreferenceService {
  async getUserPreferences(userId: string) {
    const cacheKey = `user:preferences:${userId}`;
    const cachedPreferences = await redis.get(cacheKey);
    
    if (cachedPreferences) {
      return JSON.parse(cachedPreferences);
    }

    const preferences = await UserPreference.findOne({ where: { user_id: userId } });

    if (preferences) {
      await redis.setex(cacheKey, 3600, JSON.stringify(preferences)); // Cache for 1 hour
    }

    return preferences;
  }

  async updateUserPreferences(userId: string, preferenceData: Partial<UserPreference>) {
    let preferences = await UserPreference.findOne({ where: { user_id: userId } });
    
    if (!preferences) {
      // Create new preferences if they don't exist
      preferences = await UserPreference.create({
        user_id: userId,
        ...preferenceData
      });
    } else {
      await preferences.update(preferenceData);
    }

    // Invalidate cache
    const cacheKey = `user:preferences:${userId}`;
    await redis.del(cacheKey);

    return preferences;
  }

  async getConsentSettings(userId: string) {
    const preferences = await this.getUserPreferences(userId);
    
    if (!preferences) {
      return {
        data_sharing_consent: true,
        analytics_tracking: true,
        marketing_emails: true
      };
    }

    return {
      data_sharing_consent: preferences.data_sharing_consent,
      analytics_tracking: preferences.analytics_tracking,
      marketing_emails: preferences.marketing_emails
    };
  }

  async updateConsentSettings(userId: string, consentData: {
    data_sharing_consent?: boolean;
    analytics_tracking?: boolean;
    marketing_emails?: boolean;
  }) {
    const preferences = await UserPreference.findOne({ where: { user_id: userId } });
    
    if (!preferences) {
      throw new Error('Preferences not found');
    }

    await preferences.update(consentData);
    
    // Invalidate cache
    const cacheKey = `user:preferences:${userId}`;
    await redis.del(cacheKey);

    return preferences;
  }

  async resetPreferencesToDefaults(userId: string) {
    const defaultPreferences = {
      personalization_enabled: true,
      personalization_level: 'medium',
      data_sharing_consent: true,
      analytics_tracking: true,
      marketing_emails: true,
      sort_by_default: 'relevance',
      search_refinement_style: 'simple',
      communication_frequency: 'weekly'
    };

    let preferences = await UserPreference.findOne({ where: { user_id: userId } });
    
    if (!preferences) {
      preferences = await UserPreference.create({
        user_id: userId,
        ...defaultPreferences
      });
    } else {
      await preferences.update(defaultPreferences);
    }

    // Invalidate cache
    const cacheKey = `user:preferences:${userId}`;
    await redis.del(cacheKey);

    return preferences;
  }
}

export default new PreferenceService();
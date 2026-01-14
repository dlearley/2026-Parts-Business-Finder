import { APIKeyTier } from '../keys/api-key.service';

export const TIER_LIMITS = {
  [APIKeyTier.FREE]: {
    requestsPerMin: 10,
    requestsPerDay: 1000,
    concurrent: 5
  },
  [APIKeyTier.PRO]: {
    requestsPerMin: 100,
    requestsPerDay: 100000,
    concurrent: 25
  },
  [APIKeyTier.ENTERPRISE]: {
    requestsPerMin: 1000,
    requestsPerDay: -1, // Unlimited
    concurrent: -1
  },
  [APIKeyTier.PARTNER]: {
    requestsPerMin: -1,
    requestsPerDay: -1,
    concurrent: -1
  }
};

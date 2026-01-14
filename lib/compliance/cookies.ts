export enum CookieCategory {
  ESSENTIAL = 'essential',        // Required for functionality
  ANALYTICAL = 'analytical',      // Google Analytics, Mixpanel
  MARKETING = 'marketing',        // Ads, retargeting
  PREFERENCE = 'preference',      // Language, theme preferences
  SOCIAL = 'social'              // Facebook Pixel, etc.
}

export interface CookieConsent {
  userId?: string;
  consentId: string;
  timestamp: Date;
  version: string;
  categories: {
    [CookieCategory.ESSENTIAL]: boolean;
    [CookieCategory.ANALYTICAL]: boolean;
    [CookieCategory.MARKETING]: boolean;
    [CookieCategory.PREFERENCE]: boolean;
    [CookieCategory.SOCIAL]: boolean;
  };
  ipAddress: string;
  userAgent: string;
  expiresAt: Date; // 365 days
}

export class TrackingManager {
  canTrack(category: CookieCategory): boolean {
    const consent = this.getConsent();
    if (!consent) return category === CookieCategory.ESSENTIAL;
    return consent.categories[category];
  }
  
  // Only initialize tracking libraries if consent given
  initializeGoogleAnalytics() {
    if (this.canTrack(CookieCategory.ANALYTICAL)) {
      // Load GA script
    }
  }
  
  initializeHotjar() {
    if (this.canTrack(CookieCategory.ANALYTICAL)) {
      // Load Hotjar
    }
  }
  
  private getConsent(): CookieConsent | null {
    // Implementation to retrieve consent from storage
    return null;
  }
}
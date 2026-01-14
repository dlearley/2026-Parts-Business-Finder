export enum ConsentType {
  MARKETING_EMAILS = 'marketing_emails',
  TRANSACTIONAL_EMAILS = 'transactional_emails',
  ANALYTICS = 'analytics',
  PERSONALIZATION = 'personalization',
  THIRD_PARTY_DATA = 'third_party_data',
  COMMUNICATIONS = 'communications',
  NEWSLETTERS = 'newsletters'
}

export interface UserConsent {
  userId: string;
  consentType: ConsentType;
  granted: boolean;
  grantedAt: Date;
  withdrawnAt?: Date;
  consentVersion: string;
  ipAddress: string;
  userAgent: string;
  channel: 'web' | 'email' | 'sms' | 'api';
}

export class ConsentService {
  async grantConsent(userId: string, types: ConsentType[]): Promise<void> {
    // Record each consent type
    // Send audit log
    // Update user preferences
    // Trigger any relevant webhooks
  }
  
  async withdrawConsent(userId: string, types: ConsentType[]): Promise<void> {
    // Record withdrawal
    // Stop processing for those categories
    // Delete associated data if required
    // Send audit log
  }
  
  async getConsentStatus(userId: string): Promise<Record<ConsentType, boolean>> {
    // Return current consent status
    // Check expiration dates
    return {
      marketing_emails: false,
      analytics: false,
      // ... other consent types
    };
  }
}
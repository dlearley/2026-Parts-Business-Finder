export enum PIICategory {
  // Personally Identifiable
  FULL_NAME = 'full_name',
  EMAIL = 'email',
  PHONE = 'phone',
  
  // Financial
  CREDIT_CARD = 'credit_card',
  BANK_ACCOUNT = 'bank_account',
  PAYMENT_METHOD = 'payment_method',
  
  // Government IDs
  SSN = 'ssn',
  PASSPORT = 'passport',
  DRIVER_LICENSE = 'driver_license',
  TAX_ID = 'tax_id',
  
  // Location
  HOME_ADDRESS = 'home_address',
  GPS_COORDINATES = 'gps_coordinates',
  
  // Behavior
  BROWSING_HISTORY = 'browsing_history',
  SEARCH_HISTORY = 'search_history',
  PURCHASE_HISTORY = 'purchase_history',
  
  // Biometric
  FINGERPRINT = 'fingerprint',
  FACIAL_RECOGNITION = 'facial_recognition',
  
  // Health
  HEALTH_CONDITIONS = 'health_conditions',
  MEDICATIONS = 'medications',
  
  // Other
  IP_ADDRESS = 'ip_address',
  DEVICE_ID = 'device_id',
  COOKIES = 'cookies'
}

export interface PIIField {
  name: string;
  category: PIICategory;
  sensitivity: 'high' | 'medium' | 'low';
  encryption: 'required' | 'recommended' | 'optional';
  retention: number; // days
  purpose: string[];
  legalBasis: LegalBasis;
}

export enum LegalBasis {
  CONSENT = 'consent',                    // User gave explicit consent
  CONTRACT = 'contract',                  // Necessary for contract fulfillment
  LEGAL_OBLIGATION = 'legal_obligation',  // Required by law
  VITAL_INTERESTS = 'vital_interests',    // Protecting vital interests
  PUBLIC_TASK = 'public_task',            // Public authority function
  LEGITIMATE_INTEREST = 'legitimate_interest' // Legitimate business interest
}

export interface DataProcessing {
  id: string;
  purpose: string;
  legalBasis: LegalBasis;
  description: string;
  dataCategories: PIICategory[];
  recipients: string[]; // Who has access (departments, vendors)
  retention: {
    period: number; // days
    reason: string;
  };
  processorAgreements?: string[]; // DPA references
}

// Example: User registration fields
const userFields: PIIField[] = [
  {
    name: 'email',
    category: PIICategory.EMAIL,
    sensitivity: 'high',
    encryption: 'required',
    retention: 2555, // Until account deletion + 7 years
    purpose: ['account_creation', 'communication', 'fraud_prevention'],
    legalBasis: LegalBasis.CONSENT
  },
  {
    name: 'phone',
    category: PIICategory.PHONE,
    sensitivity: 'high',
    encryption: 'required',
    retention: 2555,
    purpose: ['account_recovery', 'customer_support'],
    legalBasis: LegalBasis.CONSENT
  },
  {
    name: 'business_tax_id',
    category: PIICategory.TAX_ID,
    sensitivity: 'high',
    encryption: 'required',
    retention: 3650, // 10 years for tax compliance
    purpose: ['business_verification', 'tax_reporting'],
    legalBasis: LegalBasis.LEGAL_OBLIGATION
  }
];
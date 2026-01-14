import { PIICategory } from './data-classification';

export interface DataProcessor {
  id: string;
  name: string;
  type: 'cloud_provider' | 'analytics' | 'email' | 'payment' | 'support' | 'other';
  dpaInPlace: boolean;
  dpaSignedDate: Date;
  location: string;
  dataCategories: PIICategory[];
  purposes: string[];
  subprocessors?: string[]; // Processors they use
  contacts: {
    technical: string;
    legal: string;
  };
}

export const registeredProcessors: DataProcessor[] = [
  {
    id: 'aws',
    name: 'Amazon Web Services',
    type: 'cloud_provider',
    dpaInPlace: true,
    dpaSignedDate: new Date('2023-01-01'),
    location: 'US (with EU safeguards)',
    dataCategories: [PIICategory.EMAIL, PIICategory.IP_ADDRESS],
    purposes: ['hosting', 'storage', 'backup'],
    contacts: {
      technical: 'aws-support@amazon.com',
      legal: 'aws-legal@amazon.com'
    }
  },
  {
    id: 'stripe',
    name: 'Stripe',
    type: 'payment',
    dpaInPlace: true,
    dpaSignedDate: new Date('2023-01-01'),
    location: 'US',
    dataCategories: [PIICategory.PAYMENT_METHOD],
    purposes: ['payment_processing'],
    contacts: {
      technical: 'support@stripe.com',
      legal: 'legal@stripe.com'
    }
  },
  {
    id: 'sendgrid',
    name: 'SendGrid',
    type: 'email',
    dpaInPlace: true,
    dpaSignedDate: new Date('2023-01-01'),
    location: 'US',
    dataCategories: [PIICategory.EMAIL],
    purposes: ['email_delivery'],
    contacts: {
      technical: 'support@sendgrid.com',
      legal: 'legal@sendgrid.com'
    }
  }
];
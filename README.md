# Payment Processing & Billing System

Comprehensive payment processing, billing, and revenue management capabilities for the 2026 Parts Business Finder platform. Built with Node.js, TypeScript, Express, Prisma, PostgreSQL, and Stripe.

## Features

### Payment Gateway Integration
- **Stripe Integration**: Full integration with Stripe for secure payment processing
- **Multiple Payment Methods**: Credit/debit cards, digital wallets (Apple Pay, Google Pay)
- **PCI DSS Compliance**: Level 1 compliance through Stripe - no card data stored
- **Tokenization**: Secure tokenization of payment methods
- **Webhook Handling**: Real-time payment event processing
- **Idempotency**: Prevent double-charging with idempotency keys
- **Retry Logic**: Exponential backoff for failed payments

### Checkout Experience
- **Guest Checkout**: Allow customers to checkout without account creation
- **Multi-step Checkout**: Optimized checkout flow with clear progress
- **Saved Payment Methods**: Store payment methods for repeat customers
- **Mobile Optimized**: Responsive checkout design
- **Real-time Validation**: Client-side and server-side validation

### Invoice & Billing Management
- **Auto-generated Invoices**: Automatic invoice generation on successful payment
- **PDF Generation**: Professional invoice PDFs with company branding
- **Email Delivery**: Automatic invoice delivery to customers
- **Billing History**: Customer-accessible billing history
- **Admin Dashboard**: Revenue dashboard and financial reports
- **Multi-currency**: Invoice display in multiple currencies

### Pricing & Multi-Currency Support
- **Real-time Exchange Rates**: Automatic exchange rate updates
- **Currency Detection**: Auto-detect customer currency
- **Price Localization**: Display prices in local currency
- **Tax Calculation**: Automatic tax calculation by jurisdiction
- **Discount System**: Coupon codes and promotional pricing

### Refunds & Disputes Management
- **Refund Processing**: Full and partial refund support
- **Refund Tracking**: Status tracking throughout refund lifecycle
- **Dispute Handling**: Chargeback dispute management
- **Return Labels**: Optional return shipping label generation
- **Refund Emails**: Automatic refund notifications

### Fraud Detection & Prevention
- **Risk Scoring**: Real-time fraud risk assessment
- **Velocity Checks**: Detect suspicious transaction patterns
- **Custom Rules**: Configurable fraud detection rules
- **3D Secure**: Integration for high-risk transactions
- **Fraud Dashboard**: Admin view of fraud incidents

### Payment Analytics & Reporting
- **Revenue Dashboard**: Real-time revenue metrics
- **Payment Analytics**: Success rates, failure analysis
- **Vendor Payouts**: Automated vendor payout system
- **Financial Reports**: Daily, weekly, monthly reports
- **Tax Reports**: Tax compliance documentation

### Security & Compliance
- **PCI DSS Level 1**: Outsourced compliance through Stripe
- **TLS 1.2+**: All payment data encrypted in transit
- **Data Encryption**: Sensitive data encrypted at rest
- **Audit Logs**: Complete audit trail of all payment operations
- **Rate Limiting**: API rate limiting to prevent abuse

## Tech Stack

- **Runtime**: Node.js 20+
- **Language**: TypeScript 5.3+
- **Framework**: Express 4.18+
- **Database**: PostgreSQL 15+
- **ORM**: Prisma 5.10+
- **Payment Gateway**: Stripe 14.14+
- **PDF Generation**: PDFKit
- **Email**: Nodemailer
- **Validation**: Zod
- **Logging**: Winston

## Installation

### Prerequisites
- Node.js 20 or higher
- PostgreSQL 15 or higher
- Redis (optional, for caching)
- Stripe account with API keys

### Setup

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd payment-processing-system
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. **Set up the database**
   ```bash
   npm run prisma:generate
   npm run prisma:migrate
   ```

5. **Seed initial data** (optional)
   ```bash
   # Seed tax rates and other initial data
   npm run seed
   ```

6. **Start the development server**
   ```bash
   npm run dev
   ```

## Environment Variables

See `.env.example` for all available environment variables. Key variables:

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/payment_db"

# Stripe
STRIPE_SECRET_KEY="sk_test_..."
STRIPE_PUBLISHABLE_KEY="pk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."
STRIPE_API_VERSION="2024-01-27"

# Server
PORT=3000
NODE_ENV="development"

# Email (for invoices)
SMTP_HOST="smtp.example.com"
SMTP_PORT=587
SMTP_USER="your_email@example.com"
SMTP_PASSWORD="your_password"

# Frontend URL
FRONTEND_URL="http://localhost:3001"
```

## API Documentation

### Payments

#### Create Payment Intent
```http
POST /api/v1/payments/create
Content-Type: application/json

{
  "orderId": "order_id",
  "customerId": "customer_id",
  "amount": 99.99,
  "currency": "usd",
  "paymentMethodId": "pm_...",
  "savePaymentMethod": false
}
```

#### Confirm Payment
```http
POST /api/v1/payments/confirm
Content-Type: application/json

{
  "paymentIntentId": "pi_...",
  "paymentMethodId": "pm_...",
  "clientSecret": "pi_..._secret_..."
}
```

#### Get Payment
```http
GET /api/v1/payments/:paymentId
```

#### Create Refund
```http
POST /api/v1/payments/refund
Content-Type: application/json

{
  "paymentId": "payment_id",
  "amount": 99.99,
  "reason": "requested_by_customer"
}
```

### Orders

#### Create Order
```http
POST /api/v1/orders
Content-Type: application/json

{
  "customerId": "customer_id",
  "currency": "USD",
  "items": [
    {
      "productId": "prod_123",
      "productName": "Part Name",
      "quantity": 2,
      "unitPrice": 49.99,
      "vendorId": "vendor_123"
    }
  ],
  "shippingAddress": {
    "firstName": "John",
    "lastName": "Doe",
    "line1": "123 Main St",
    "city": "San Francisco",
    "state": "CA",
    "postalCode": "94102",
    "country": "US"
  },
  "shippingCost": 10.00,
  "couponCode": "SAVE10"
}
```

### Invoices

#### Get Customer Invoices
```http
GET /api/v1/invoices/customer/:customerId
```

#### Download Invoice PDF
```http
GET /api/v1/invoices/:invoiceId/download
```

### Admin

#### Dashboard Statistics
```http
GET /api/v1/admin/dashboard?days=30
```

#### Revenue Analytics
```http
GET /api/v1/admin/revenue?startDate=2024-01-01&endDate=2024-01-31
```

#### Fraud Logs
```http
GET /api/v1/admin/fraud-logs?level=HIGH
```

## Database Schema

The database includes the following main models:

- **Customer**: Customer accounts (B2B and B2C)
- **Order**: Order records with items
- **Payment**: Payment transactions
- **PaymentMethod**: Payment method records
- **Invoice**: Invoice records
- **Refund**: Refund records
- **Dispute**: Chargeback/dispute records
- **Subscription**: Subscription records
- **Coupon**: Discount codes
- **TaxRate**: Tax rate configurations
- **ExchangeRate**: Currency exchange rates
- **FraudLog**: Fraud detection logs
- **WebhookEvent**: Webhook event logs

See `prisma/schema.prisma` for complete schema details.

## Stripe Webhooks

Configure the following webhook endpoints in your Stripe dashboard:

```
https://your-domain.com/api/v1/webhooks/stripe
```

Handle events:
- `payment_intent.succeeded`
- `payment_intent.payment_failed`
- `payment_intent.canceled`
- `charge.refunded`
- `charge.dispute.created`
- `charge.dispute.updated`
- `charge.dispute.closed`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.payment_succeeded`
- `invoice.payment_failed`

## Security Best Practices

1. **Never log or store card data**: All card data is handled by Stripe
2. **Use HTTPS**: All payment endpoints require HTTPS
3. **Validate all inputs**: Server-side validation with Zod
4. **Rate limiting**: API rate limiting configured
5. **Secure environment variables**: Never commit `.env` files
6. **Regular updates**: Keep dependencies updated
7. **Audit logs**: All payment operations are logged

## Testing

```bash
# Run unit tests
npm test

# Run integration tests
npm run test:integration

# Run with coverage
npm run test:coverage
```

## Deployment

### Prerequisites for Production
- Valid SSL certificate
- Production Stripe API keys
- PostgreSQL database with backups
- Redis for production caching
- SMTP service for emails
- Monitoring and alerting setup

### Deployment Steps
1. Build the project: `npm run build`
2. Set up production environment variables
3. Run database migrations
4. Start the process with a process manager (PM2, systemd, etc.)
5. Configure Stripe webhook endpoints
6. Set up monitoring and logging

## Monitoring

The system includes comprehensive logging:
- **Application logs**: Combined operations log
- **Payment logs**: Dedicated payment operation log
- **Fraud logs**: Fraud detection events log
- **Error logs**: Error-specific log

All logs are structured JSON for easy parsing and analysis.

## Support

For issues or questions:
- Email: support@partsbusinessfinder.com
- Documentation: [Internal Wiki]
- Issue Tracker: [Jira/GitHub Issues]

## License

Proprietary - All rights reserved

## Changelog

### Version 1.0.0 (2024)
- Initial release
- Stripe integration
- Checkout flow
- Invoice generation
- Fraud detection
- Multi-currency support
- Admin dashboard
- Webhook handlers
- Full API documentation

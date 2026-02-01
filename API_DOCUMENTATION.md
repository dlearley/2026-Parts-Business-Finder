# API Documentation

## Base URL
```
Production: https://api.partsbusinessfinder.com/api/v1
Development: http://localhost:3000/api/v1
```

## Authentication
Currently, the API does not require authentication for payment operations. In production, implement JWT-based authentication or API keys for admin endpoints.

## Common Response Format

### Success Response
```json
{
  "success": true,
  "data": { ... }
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "message": "Error message",
    "details": { ... }
  }
}
```

## Endpoints

### Payments

#### Create Payment Intent
Create a payment intent for processing a payment.

**Endpoint:** `POST /payments/create`

**Request Body:**
```json
{
  "orderId": "order_id",
  "customerId": "customer_id",
  "amount": 99.99,
  "currency": "usd",
  "paymentMethodId": "pm_xxx",
  "savePaymentMethod": false,
  "customerEmail": "customer@example.com",
  "customerName": "John Doe",
  "metadata": {}
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "paymentId": "payment_uuid",
    "paymentIntentId": "pi_xxx",
    "clientSecret": "pi_xxx_secret_xxx",
    "amount": 9999,
    "currency": "usd",
    "status": "requires_payment_method",
    "fraudCheck": {
      "score": 10,
      "level": "LOW",
      "action": "ALLOWED"
    },
    "requiresAction": false
  }
}
```

#### Confirm Payment
Confirm and complete a payment.

**Endpoint:** `POST /payments/confirm`

**Request Body:**
```json
{
  "paymentIntentId": "pi_xxx",
  "paymentMethodId": "pm_xxx",
  "clientSecret": "pi_xxx_secret_xxx"
}
```

#### Get Payment
Retrieve payment details.

**Endpoint:** `GET /payments/:paymentId`

#### List Payments
List payments with optional filters.

**Endpoint:** `GET /payments`

**Query Parameters:**
- `customerId` - Filter by customer
- `status` - Filter by status
- `page` - Page number (default: 1)
- `limit` - Items per page (default: 20)

#### Create Refund
Process a refund.

**Endpoint:** `POST /payments/refund`

**Request Body:**
```json
{
  "paymentId": "payment_uuid",
  "amount": 99.99,
  "reason": "requested_by_customer"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "refundId": "refund_uuid",
    "paymentId": "payment_uuid",
    "amount": 99.99,
    "status": "COMPLETED",
    "createdAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### Orders

#### Create Order
Create a new order.

**Endpoint:** `POST /orders`

**Request Body:**
```json
{
  "customerId": "customer_uuid",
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
    "line2": "Apt 4",
    "city": "San Francisco",
    "state": "CA",
    "postalCode": "94102",
    "country": "US"
  },
  "shippingCost": 10.00,
  "couponCode": "SAVE10",
  "notes": "Special instructions",
  "isGuest": false
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "order_uuid",
    "orderNumber": "ORD-240101-0001",
    "customerId": "customer_uuid",
    "subtotal": 99.98,
    "shipping": 10.00,
    "tax": 9.00,
    "discount": 10.00,
    "total": 108.98,
    "status": "PENDING",
    "items": [...]
  }
}
```

#### Get Order
Retrieve order details.

**Endpoint:** `GET /orders/:orderId`

#### Get Order by Number
Retrieve order by order number.

**Endpoint:** `GET /orders/number/:orderNumber`

#### List Customer Orders
Get orders for a specific customer.

**Endpoint:** `GET /orders/customer/:customerId`

**Query Parameters:**
- `status` - Filter by status
- `page` - Page number
- `limit` - Items per page

#### Update Order Status
Update order status (admin).

**Endpoint:** `PATCH /orders/:orderId/status`

**Request Body:**
```json
{
  "status": "SHIPPED"
}
```

#### Cancel Order
Cancel an order.

**Endpoint:** `POST /orders/:orderId/cancel`

**Request Body:**
```json
{
  "reason": "Customer request"
}
```

### Invoices

#### Get Invoice
Retrieve invoice details.

**Endpoint:** `GET /invoices/:invoiceId`

#### Get Invoice by Number
Retrieve invoice by invoice number.

**Endpoint:** `GET /invoices/number/:invoiceNumber`

#### Get Customer Invoices
Get invoices for a specific customer.

**Endpoint:** `GET /invoices/customer/:customerId`

#### Download Invoice PDF
Download invoice as PDF.

**Endpoint:** `GET /invoices/:invoiceId/download`

#### Resend Invoice Email
Resend invoice email to customer.

**Endpoint:** `POST /invoices/:invoiceId/resend`

#### Generate Invoice from Order
Generate invoice for existing order.

**Endpoint:** `POST /invoices/from-order/:orderId`

### Customers

#### Create Customer
Create a new customer account.

**Endpoint:** `POST /customers`

**Request Body:**
```json
{
  "email": "customer@example.com",
  "password": "securePassword123",
  "firstName": "John",
  "lastName": "Doe",
  "company": "Company Inc.",
  "taxId": "123456789",
  "phone": "+1234567890"
}
```

#### Get Customer
Retrieve customer details.

**Endpoint:** `GET /customers/:customerId`

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "customer_uuid",
    "email": "customer@example.com",
    "firstName": "John",
    "lastName": "Doe",
    "company": "Company Inc.",
    "statistics": {
      "totalOrders": 5,
      "totalSpent": 499.95,
      "unpaidInvoices": 0
    },
    "orders": [...],
    "billingAddresses": [...]
  }
}
```

#### Update Customer
Update customer information.

**Endpoint:** `PATCH /customers/:customerId`

#### Add Address
Add billing or shipping address.

**Endpoint:** `POST /customers/:customerId/addresses`

**Request Body:**
```json
{
  "type": "BILLING",
  "firstName": "John",
  "lastName": "Doe",
  "line1": "123 Main St",
  "city": "San Francisco",
  "state": "CA",
  "postalCode": "94102",
  "country": "US",
  "isDefault": true
}
```

#### Get Customer Addresses
Get all addresses for a customer.

**Endpoint:** `GET /customers/:customerId/addresses`

#### Get Customer Billing History
Get billing history for a customer.

**Endpoint:** `GET /customers/:customerId/billing-history`

#### Get Customer Credits
Get customer credit balance.

**Endpoint:** `GET /customers/:customerId/credits`

### Admin

#### Dashboard
Get admin dashboard statistics.

**Endpoint:** `GET /admin/dashboard`

**Query Parameters:**
- `days` - Number of days to analyze (default: 30)

**Response:**
```json
{
  "success": true,
  "data": {
    "overview": {
      "totalRevenue": 10000.00,
      "totalOrders": 150,
      "totalCustomers": 500,
      "pendingPayments": 5,
      "failedPayments": 2,
      "pendingRefunds": 3,
      "activeDisputes": 1
    },
    "revenueByDay": [...],
    "recentOrders": [...],
    "fraudStatistics": {...}
  }
}
```

#### Revenue Analytics
Get revenue analytics.

**Endpoint:** `GET /admin/revenue`

**Query Parameters:**
- `startDate` - Start date (ISO format)
- `endDate` - End date (ISO format)
- `currency` - Filter by currency
- `groupBy` - Group by period (day, week, month)

#### Payment Analytics
Get payment analytics.

**Endpoint:** `GET /admin/payments/analytics`

#### List All Payments (Admin)
List all payments with full details.

**Endpoint:** `GET /admin/payments`

#### List All Refunds (Admin)
List all refunds.

**Endpoint:** `GET /admin/refunds`

#### List All Disputes (Admin)
List all chargeback disputes.

**Endpoint:** `GET /admin/disputes`

#### Vendor Payouts
Manage vendor payouts.

**Endpoint:** `GET /admin/payouts`

#### Fraud Logs
Get fraud detection logs.

**Endpoint:** `GET /admin/fraud-logs`

#### Tax Rates
Manage tax rate configurations.

**Endpoint:** `GET /admin/tax-rates`

#### Coupons
Manage discount coupons.

**Endpoint:** `GET /admin/coupons`

#### Daily Financial Report
Generate daily financial report.

**Endpoint:** `GET /admin/reports/daily`

**Query Parameters:**
- `date` - Target date (ISO format, default: today)

#### Maintenance Tasks
Run maintenance tasks.

**Endpoint:** `POST /admin/maintenance`

**Request Body:**
```json
{
  "task": "cleanup-exchange-rates"
}
```

### Health Checks

#### Basic Health Check
Check if service is running.

**Endpoint:** `GET /health`

#### Detailed Health Check
Check all service dependencies.

**Endpoint:** `GET /health/detailed`

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2024-01-01T12:00:00.000Z",
  "uptime": 3600,
  "environment": "production",
  "services": {
    "database": "healthy",
    "stripe": "configured",
    "email": "configured"
  },
  "version": "1.0.0"
}
```

## Webhooks

### Stripe Webhook
Handle Stripe webhook events.

**Endpoint:** `POST /webhooks/stripe`

**Events Handled:**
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

## Error Codes

| HTTP Status | Error Type | Description |
|-------------|------------|-------------|
| 400 | Bad Request | Invalid request data |
| 401 | Unauthorized | Authentication required |
| 403 | Forbidden | Insufficient permissions |
| 404 | Not Found | Resource not found |
| 409 | Conflict | Resource already exists |
| 422 | Validation Error | Input validation failed |
| 429 | Too Many Requests | Rate limit exceeded |
| 500 | Internal Server Error | Server error |
| 503 | Service Unavailable | Service temporarily unavailable |

## Rate Limiting

- **Window**: 15 minutes
- **Max Requests**: 100 per IP
- **Response Headers**:
  - `X-RateLimit-Limit`: Maximum requests
  - `X-RateLimit-Remaining`: Remaining requests
  - `X-RateLimit-Reset`: Reset time

## Idempotency

All payment creation requests support idempotency to prevent duplicate processing. Include a unique `idempotencyKey` in the request.

## Webhook Security

All webhooks are verified using the provider's signature validation. Configure webhook secrets in environment variables.

## Pagination

All list endpoints support pagination:
- `page` - Page number (default: 1)
- `limit` - Items per page (default: 20, max: 100)

Response includes pagination metadata:
```json
{
  "success": true,
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "totalPages": 5
  }
}
```

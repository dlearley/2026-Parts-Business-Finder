# User Profile & Preference API Documentation

## Base URL

`https://api.partsfinder.com/v1` (Production)
`http://localhost:3001/api/v1` (Development)

## Authentication

All endpoints require authentication using JWT tokens.

### Authentication Header

```
Authorization: Bearer <your-jwt-token>
```

### Mock Authentication (Development)

In development mode, you can use the `MOCK_USER_ID` environment variable to simulate authentication without a token.

## User Profile Endpoints

### Get Current User Profile

```http
GET /users/me
```

**Response:**
```json
{
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "email": "user@example.com",
  "username": "johndoe",
  "first_name": "John",
  "last_name": "Doe",
  "phone": "+1234567890",
  "account_type": "individual",
  "business_name": "John's Auto Shop",
  "business_category": "Auto Repair",
  "language": "en",
  "timezone": "America/New_York",
  "currency": "USD",
  "verified": true,
  "verified_at": "2023-01-15T10:30:00Z",
  "created_at": "2023-01-01T08:00:00Z",
  "updated_at": "2023-01-15T10:30:00Z",
  "addresses": [
    {
      "id": "addr-123",
      "address_type": "primary",
      "street": "123 Main St",
      "city": "Anytown",
      "state": "CA",
      "zipcode": "12345",
      "country": "US",
      "is_primary": true
    }
  ],
  "vehicles": [
    {
      "id": "veh-123",
      "name": "Daily Driver",
      "year": 2020,
      "make": "Toyota",
      "model": "Camry",
      "trim": "LE",
      "mileage": 45000,
      "is_primary": true
    }
  ]
}
```

### Update User Profile

```http
PUT /users/me
```

**Request Body:**
```json
{
  "first_name": "John",
  "last_name": "Doe",
  "phone": "+1234567890",
  "language": "en",
  "timezone": "America/New_York",
  "currency": "USD"
}
```

**Response:**
```json
{
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "email": "user@example.com",
  "first_name": "John",
  "last_name": "Doe",
  "phone": "+1234567890",
  "language": "en",
  "timezone": "America/New_York",
  "currency": "USD",
  "updated_at": "2023-01-15T10:30:00Z"
}
```

## Address Management Endpoints

### Get User Addresses

```http
GET /users/me/addresses
```

**Response:**
```json
[
  {
    "id": "addr-123",
    "address_type": "primary",
    "street": "123 Main St",
    "city": "Anytown",
    "state": "CA",
    "zipcode": "12345",
    "country": "US",
    "is_primary": true
  },
  {
    "id": "addr-456",
    "address_type": "shipping",
    "street": "456 Business Ave",
    "city": "Commercetown",
    "state": "CA",
    "zipcode": "67890",
    "country": "US",
    "is_primary": false
  }
]
```

### Add New Address

```http
POST /users/me/addresses
```

**Request Body:**
```json
{
  "address_type": "shipping",
  "street": "456 Business Ave",
  "city": "Commercetown",
  "state": "CA",
  "zipcode": "67890",
  "country": "US",
  "is_primary": false
}
```

**Response:**
```json
{
  "id": "addr-456",
  "user_id": "123e4567-e89b-12d3-a456-426614174000",
  "address_type": "shipping",
  "street": "456 Business Ave",
  "city": "Commercetown",
  "state": "CA",
  "zipcode": "67890",
  "country": "US",
  "is_primary": false,
  "created_at": "2023-01-15T10:30:00Z",
  "updated_at": "2023-01-15T10:30:00Z"
}
```

### Update Address

```http
PUT /users/me/addresses/{addressId}
```

**Request Body:**
```json
{
  "street": "456 Updated Ave",
  "city": "Commercetown",
  "state": "CA",
  "zipcode": "67890",
  "country": "US"
}
```

**Response:**
```json
{
  "id": "addr-456",
  "user_id": "123e4567-e89b-12d3-a456-426614174000",
  "address_type": "shipping",
  "street": "456 Updated Ave",
  "city": "Commercetown",
  "state": "CA",
  "zipcode": "67890",
  "country": "US",
  "is_primary": false,
  "created_at": "2023-01-15T10:30:00Z",
  "updated_at": "2023-01-15T11:00:00Z"
}
```

### Delete Address

```http
DELETE /users/me/addresses/{addressId}
```

**Response:**
```json
{
  "success": true
}
```

### Set Primary Address

```http
POST /users/me/addresses/{addressId}/set-primary
```

**Response:**
```json
{
  "id": "addr-456",
  "user_id": "123e4567-e89b-12d3-a456-426614174000",
  "address_type": "shipping",
  "street": "456 Business Ave",
  "city": "Commercetown",
  "state": "CA",
  "zipcode": "67890",
  "country": "US",
  "is_primary": true,
  "created_at": "2023-01-15T10:30:00Z",
  "updated_at": "2023-01-15T11:00:00Z"
}
```

## Vehicle Management Endpoints

### Get User Vehicles

```http
GET /users/me/vehicles
```

**Response:**
```json
[
  {
    "id": "veh-123",
    "name": "Daily Driver",
    "year": 2020,
    "make": "Toyota",
    "model": "Camry",
    "trim": "LE",
    "body_type": "sedan",
    "engine_type": "gas",
    "vin": "1HGCM82633A123456",
    "license_plate": "ABC123",
    "color": "Silver",
    "mileage": 45000,
    "is_primary": true,
    "added_at": "2023-01-10T09:00:00Z",
    "updated_at": "2023-01-15T10:00:00Z",
    "compatible_parts_count": 1250,
    "last_compatible_parts_sync": "2023-01-14T08:00:00Z"
  },
  {
    "id": "veh-456",
    "name": "Work Truck",
    "year": 2018,
    "make": "Ford",
    "model": "F-150",
    "trim": "XLT",
    "body_type": "truck",
    "engine_type": "gas",
    "mileage": 85000,
    "is_primary": false,
    "added_at": "2023-01-12T14:30:00Z",
    "updated_at": "2023-01-12T14:30:00Z",
    "compatible_parts_count": 2100,
    "last_compatible_parts_sync": "2023-01-12T14:30:00Z"
  }
]
```

### Add New Vehicle

```http
POST /users/me/vehicles
```

**Request Body:**
```json
{
  "name": "Daily Driver",
  "year": 2020,
  "make": "Toyota",
  "model": "Camry",
  "trim": "LE",
  "body_type": "sedan",
  "engine_type": "gas",
  "vin": "1HGCM82633A123456",
  "license_plate": "ABC123",
  "color": "Silver",
  "mileage": 45000,
  "is_primary": true
}
```

**Response:**
```json
{
  "id": "veh-123",
  "user_id": "123e4567-e89b-12d3-a456-426614174000",
  "name": "Daily Driver",
  "year": 2020,
  "make": "Toyota",
  "model": "Camry",
  "trim": "LE",
  "body_type": "sedan",
  "engine_type": "gas",
  "vin": "1HGCM82633A123456",
  "license_plate": "ABC123",
  "color": "Silver",
  "mileage": 45000,
  "is_primary": true,
  "added_at": "2023-01-15T10:30:00Z",
  "updated_at": "2023-01-15T10:30:00Z",
  "compatible_parts_count": 0,
  "last_compatible_parts_sync": null
}
```

### Get Vehicle by ID

```http
GET /users/me/vehicles/{vehicleId}
```

**Response:**
```json
{
  "id": "veh-123",
  "user_id": "123e4567-e89b-12d3-a456-426614174000",
  "name": "Daily Driver",
  "year": 2020,
  "make": "Toyota",
  "model": "Camry",
  "trim": "LE",
  "body_type": "sedan",
  "engine_type": "gas",
  "vin": "1HGCM82633A123456",
  "license_plate": "ABC123",
  "color": "Silver",
  "mileage": 45000,
  "is_primary": true,
  "added_at": "2023-01-10T09:00:00Z",
  "updated_at": "2023-01-15T10:00:00Z",
  "compatible_parts_count": 1250,
  "last_compatible_parts_sync": "2023-01-14T08:00:00Z"
}
```

### Update Vehicle

```http
PUT /users/me/vehicles/{vehicleId}
```

**Request Body:**
```json
{
  "name": "Updated Daily Driver",
  "mileage": 46000
}
```

**Response:**
```json
{
  "id": "veh-123",
  "user_id": "123e4567-e89b-12d3-a456-426614174000",
  "name": "Updated Daily Driver",
  "year": 2020,
  "make": "Toyota",
  "model": "Camry",
  "trim": "LE",
  "body_type": "sedan",
  "engine_type": "gas",
  "vin": "1HGCM82633A123456",
  "license_plate": "ABC123",
  "color": "Silver",
  "mileage": 46000,
  "is_primary": true,
  "added_at": "2023-01-10T09:00:00Z",
  "updated_at": "2023-01-15T11:00:00Z",
  "compatible_parts_count": 1250,
  "last_compatible_parts_sync": "2023-01-14T08:00:00Z"
}
```

### Delete Vehicle

```http
DELETE /users/me/vehicles/{vehicleId}
```

**Response:**
```json
{
  "success": true
}
```

### Set Primary Vehicle

```http
POST /users/me/vehicles/{vehicleId}/set-primary
```

**Response:**
```json
{
  "id": "veh-456",
  "user_id": "123e4567-e89b-12d3-a456-426614174000",
  "name": "Work Truck",
  "year": 2018,
  "make": "Ford",
  "model": "F-150",
  "trim": "XLT",
  "body_type": "truck",
  "engine_type": "gas",
  "mileage": 85000,
  "is_primary": true,
  "added_at": "2023-01-12T14:30:00Z",
  "updated_at": "2023-01-15T11:00:00Z",
  "compatible_parts_count": 2100,
  "last_compatible_parts_sync": "2023-01-12T14:30:00Z"
}
```

### Get Compatible Parts for Vehicle

```http
GET /users/me/vehicles/{vehicleId}/compatible-parts
```

**Query Parameters:**
- `limit`: Number of results to return (default: 20)
- `offset`: Pagination offset (default: 0)
- `category`: Filter by part category
- `brand`: Filter by brand
- `price_min`: Minimum price
- `price_max`: Maximum price

**Response:**
```json
{
  "vehicle": {
    "id": "veh-123",
    "name": "Daily Driver",
    "year": 2020,
    "make": "Toyota",
    "model": "Camry"
  },
  "parts": [
    {
      "id": "part-123",
      "name": "Brake Pads",
      "description": "Ceramic brake pads for Toyota Camry 2018-2023",
      "price": 49.99,
      "brand": "Bosch",
      "category": "Brakes",
      "condition": "new",
      "warranty": "1 year",
      "compatible_reason": "Direct fit for your vehicle"
    }
  ],
  "total": 1250,
  "filtersApplied": {
    "limit": 20,
    "offset": 0
  }
}
```

### Sync Compatible Parts Count

```http
POST /users/me/vehicles/{vehicleId}/sync-compatible-parts
```

**Response:**
```json
{
  "success": true,
  "compatiblePartsCount": 1250
}
```

## Preference Management Endpoints

### Get User Preferences

```http
GET /users/me/preferences
```

**Response:**
```json
{
  "id": "pref-123",
  "user_id": "123e4567-e89b-12d3-a456-426614174000",
  "preferred_vendors": ["vendor-1", "vendor-2"],
  "preferred_categories": ["Brakes", "Filters"],
  "preferred_brands": ["Bosch", "ACDelco"],
  "preferred_price_min": 10,
  "preferred_price_max": 500,
  "oem_vs_aftermarket": "no_preference",
  "sort_by_default": "relevance",
  "search_refinement_style": "simple",
  "personalization_enabled": true,
  "personalization_level": "medium",
  "data_sharing_consent": true,
  "analytics_tracking": true,
  "marketing_emails": true,
  "preferred_contact_method": "email",
  "communication_frequency": "weekly",
  "created_at": "2023-01-15T10:30:00Z",
  "updated_at": "2023-01-15T10:30:00Z"
}
```

### Update User Preferences

```http
PUT /users/me/preferences
```

**Request Body:**
```json
{
  "preferred_vendors": ["vendor-1", "vendor-2"],
  "preferred_categories": ["Brakes", "Filters"],
  "preferred_brands": ["Bosch", "ACDelco"],
  "preferred_price_min": 10,
  "preferred_price_max": 500,
  "oem_vs_aftermarket": "no_preference",
  "sort_by_default": "relevance",
  "search_refinement_style": "simple",
  "personalization_enabled": true,
  "personalization_level": "medium",
  "data_sharing_consent": true,
  "analytics_tracking": true,
  "marketing_emails": true,
  "preferred_contact_method": "email",
  "communication_frequency": "weekly"
}
```

**Response:**
```json
{
  "id": "pref-123",
  "user_id": "123e4567-e89b-12d3-a456-426614174000",
  "preferred_vendors": ["vendor-1", "vendor-2"],
  "preferred_categories": ["Brakes", "Filters"],
  "preferred_brands": ["Bosch", "ACDelco"],
  "preferred_price_min": 10,
  "preferred_price_max": 500,
  "oem_vs_aftermarket": "no_preference",
  "sort_by_default": "relevance",
  "search_refinement_style": "simple",
  "personalization_enabled": true,
  "personalization_level": "medium",
  "data_sharing_consent": true,
  "analytics_tracking": true,
  "marketing_emails": true,
  "preferred_contact_method": "email",
  "communication_frequency": "weekly",
  "created_at": "2023-01-15T10:30:00Z",
  "updated_at": "2023-01-15T11:00:00Z"
}
```

### Get Consent Settings

```http
GET /users/me/preferences/consents
```

**Response:**
```json
{
  "data_sharing_consent": true,
  "analytics_tracking": true,
  "marketing_emails": true
}
```

### Update Consent Settings

```http
PUT /users/me/preferences/consents
```

**Request Body:**
```json
{
  "data_sharing_consent": false,
  "analytics_tracking": true,
  "marketing_emails": false
}
```

**Response:**
```json
{
  "id": "pref-123",
  "user_id": "123e4567-e89b-12d3-a456-426614174000",
  "data_sharing_consent": false,
  "analytics_tracking": true,
  "marketing_emails": false,
  "created_at": "2023-01-15T10:30:00Z",
  "updated_at": "2023-01-15T11:00:00Z"
}
```

### Reset Preferences to Defaults

```http
POST /users/me/preferences/reset
```

**Response:**
```json
{
  "id": "pref-123",
  "user_id": "123e4567-e89b-12d3-a456-426614174000",
  "personalization_enabled": true,
  "personalization_level": "medium",
  "data_sharing_consent": true,
  "analytics_tracking": true,
  "marketing_emails": true,
  "sort_by_default": "relevance",
  "search_refinement_style": "simple",
  "communication_frequency": "weekly",
  "created_at": "2023-01-15T10:30:00Z",
  "updated_at": "2023-01-15T11:00:00Z"
}
```

## Error Responses

### 400 Bad Request

```json
{
  "errors": [
    {
      "msg": "Invalid value",
      "param": "email",
      "location": "body"
    }
  ]
}
```

### 401 Unauthorized

```json
{
  "error": "Unauthorized"
}
```

### 403 Forbidden

```json
{
  "error": "Invalid token"
}
```

### 404 Not Found

```json
{
  "error": "Not Found",
  "message": "Cannot GET /invalid-route"
}
```

### 429 Too Many Requests

```json
{
  "error": "Too many requests",
  "message": "Please try again later"
}
```

### 500 Internal Server Error

```json
{
  "error": "Internal Server Error",
  "message": "Something went wrong"
}
```

## Rate Limiting

The API implements rate limiting to prevent abuse:
- **Window**: 15 minutes
- **Limit**: 100 requests per window
- **Response**: 429 Too Many Requests

## Caching

The API uses Redis for caching:
- **User Profile**: 30 minutes
- **Vehicle List**: 5 minutes
- **Preferences**: 1 hour

## Webhooks

The system supports webhooks for important events:
- `user.profile.updated` - User profile updated
- `user.vehicle.added` - Vehicle added to user account
- `user.vehicle.removed` - Vehicle removed from user account
- `user.preferences.updated` - User preferences updated

## Versioning

The API uses semantic versioning in the URL path:
- Current version: `/api/v1/`
- Future versions will be `/api/v2/`, etc.

## Deprecation Policy

Deprecated endpoints will be:
1. Marked as deprecated in documentation
2. Return deprecation warning in response headers
3. Removed after 6 months

## Support

For API support, contact: api-support@partsfinder.com
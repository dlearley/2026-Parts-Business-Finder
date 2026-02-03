# Parts Finder User Profile & Preference System

A comprehensive user profile and preference management system for the Parts Finder platform.

## Overview

This system provides:
- Extended user profiles with identity, contact, and location information
- Vehicle fleet management with compatibility tracking
- Shopping preferences and personalization settings
- Saved searches and wishlists
- Purchase and browsing history tracking
- User segmentation for personalized experiences

## Architecture

### Backend
- **Framework**: Express.js with TypeScript
- **Database**: PostgreSQL (primary) + ClickHouse (analytics)
- **Caching**: Redis
- **Job Queue**: Bull
- **Validation**: Zod + Express Validator

### Frontend
- **Framework**: React 18 with TypeScript
- **State Management**: Zustand + React Query
- **UI Components**: Custom components with Radix UI primitives
- **Forms**: React Hook Form + Zod validation
- **Styling**: Tailwind CSS

### Database Schema

The system includes the following main tables:
- `user_profiles` - Core user information
- `user_addresses` - Multiple addresses per user
- `user_vehicles` - Vehicle fleet management
- `user_preferences` - Shopping and personalization preferences
- `saved_searches` - Saved search queries
- `wishlists` and `wishlist_items` - Wishlist management
- `user_segments` - Calculated user segments

## Setup

### Prerequisites
- Node.js 18+
- PostgreSQL 12+
- Redis 6+
- Docker (optional, for containerized deployment)

### Installation

1. Clone the repository:
```bash
git clone https://github.com/your-repo/parts-finder-user-profile.git
cd parts-finder-user-profile
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your configuration
```

4. Run database migrations:
```bash
npm run migrate
```

5. Start the development servers:
```bash
npm run dev
```

### Environment Variables

Create a `.env` file in the root directory with the following variables:

```env
# Backend
NODE_ENV=development
PORT=3001
API_PREFIX=/api/v1
JWT_SECRET=your-secret-key
JWT_EXPIRES_IN=1d

# Database
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=parts_finder
DB_SSL=false

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0
REDIS_TLS=false

# Development
MOCK_USER_ID=123e4567-e89b-12d3-a456-426614174000
```

## API Endpoints

### User Profile
- `GET /api/v1/users/me` - Get current user profile
- `PUT /api/v1/users/me` - Update user profile
- `GET /api/v1/users/me/addresses` - Get user addresses
- `POST /api/v1/users/me/addresses` - Add new address
- `PUT /api/v1/users/me/addresses/:addressId` - Update address
- `DELETE /api/v1/users/me/addresses/:addressId` - Delete address

### Vehicles
- `GET /api/v1/users/me/vehicles` - Get all vehicles
- `POST /api/v1/users/me/vehicles` - Add new vehicle
- `PUT /api/v1/users/me/vehicles/:vehicleId` - Update vehicle
- `DELETE /api/v1/users/me/vehicles/:vehicleId` - Delete vehicle
- `GET /api/v1/users/me/vehicles/:vehicleId/compatible-parts` - Get compatible parts

### Preferences
- `GET /api/v1/users/me/preferences` - Get user preferences
- `PUT /api/v1/users/me/preferences` - Update preferences
- `GET /api/v1/users/me/preferences/consents` - Get consent settings
- `PUT /api/v1/users/me/preferences/consents` - Update consent settings

### Saved Searches
- `GET /api/v1/users/me/saved-searches` - List saved searches
- `POST /api/v1/users/me/saved-searches` - Create saved search
- `GET /api/v1/users/me/saved-searches/:searchId` - Get saved search
- `PUT /api/v1/users/me/saved-searches/:searchId` - Update saved search
- `DELETE /api/v1/users/me/saved-searches/:searchId` - Delete saved search

### Wishlists
- `GET /api/v1/users/me/wishlists` - Get user wishlists
- `POST /api/v1/users/me/wishlists` - Create new wishlist
- `PUT /api/v1/users/me/wishlists/:wishlistId` - Update wishlist
- `DELETE /api/v1/users/me/wishlists/:wishlistId` - Delete wishlist
- `POST /api/v1/users/me/wishlists/:wishlistId/items` - Add item to wishlist
- `DELETE /api/v1/users/me/wishlists/:wishlistId/items/:itemId` - Remove item from wishlist

## Development

### Running the project

- **Development mode**: `npm run dev`
- **Backend only**: `cd backend && npm run dev`
- **Frontend only**: `cd frontend && npm run dev`

### Testing

- **Unit tests**: `npm run test:unit`
- **Integration tests**: `npm run test:integration`
- **E2E tests**: `npm run test:e2e`
- **All tests**: `npm test`

### Building for production

```bash
npm run build
```

### Running in production

```bash
# Start backend
cd backend && npm start

# Start frontend (after building)
cd frontend && npm run preview
```

## Database Migrations

The system uses Sequelize migrations for database schema management.

### Creating a new migration

```bash
npx sequelize-cli migration:generate --name migration-name
```

### Running migrations

```bash
npm run migrate
```

### Reverting migrations

```bash
npx sequelize-cli db:migrate:undo
```

## Deployment

### Docker

The project includes Docker configuration for containerized deployment.

```bash
docker-compose up --build
```

### Kubernetes

Kubernetes manifests are available in the `k8s/` directory for production deployment.

## Monitoring

The system includes:
- Request logging with Morgan
- Error tracking with Winston
- Performance monitoring endpoints
- Health check endpoint at `/health`

## Contributing

Please follow the existing code style and patterns. All contributions should include:
- Unit tests for new functionality
- Documentation updates
- TypeScript type definitions

## License

MIT License

## Support

For issues and questions, please use the GitHub issue tracker.
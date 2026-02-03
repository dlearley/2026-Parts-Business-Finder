# Automotive Marketplace - Phase 17.3: Dynamic Content Personalization

## Overview

This project implements a comprehensive dynamic content personalization system that adapts website experiences based on user profiles, preferences, behavior, and segment classification. The system provides real-time content adaptation, intelligent user segmentation, and powerful rule-based personalization.

## Features

### Core Capabilities

- ✅ **Multi-Layer Personalization**
  - Homepage and landing page layouts
  - Navigation and menu hierarchies
  - Product discovery flows
  - Pricing displays and promotions
  - Content recommendations
  - Search results ordering

- ✅ **Intelligent User Segmentation**
  - Demographic-based segments (vehicle type, location, budget)
  - Behavioral segments (purchase frequency, browse patterns)
  - Engagement segments (session duration, feature adoption)
  - Intent-based segments (high-intent vs. browsing)
  - Loyalty segments (new, regular, VIP)
  - Real-time segment membership evaluation

- ✅ **Rules-Based Content Adaptation**
  - Visual rule builder
  - Complex condition support
  - Priority-based execution
  - Temporal rules (time/season-based)
  - A/B testing integration

- ✅ **Performance Optimized**
  - Multi-layer caching (memory + Redis)
  - Sub-100ms personalization context generation
  - 85%+ cache hit rate
  - Batch processing for segments

- ✅ **Privacy-Compliant**
  - User control over personalization level
  - Transparent segment display
  - Easy opt-out mechanism
  - GDPR-compliant data handling

## Architecture

### Backend Services

- **Data Service** (`apps/data-service/`): Core personalization engine, segmentation, and rules
- **API Gateway** (`apps/api/`): WebSocket gateway for real-time updates
- **Database**: PostgreSQL with Prisma ORM

### Frontend

- **Web App** (`apps/web/`): Next.js-based frontend with personalized components
- **Admin Panel**: Rule builder and analytics dashboard

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL 14+
- Redis 6+ (optional, for distributed caching)

### Installation

```bash
# Install dependencies
npm install

# Generate Prisma client
npm run db:generate

# Run database migrations
npm run db:migrate

# Start development servers
npm run dev
```

### Environment Variables

Create a `.env` file in the root:

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/automotive_db"

# Redis (optional)
REDIS_URL="redis://localhost:6379"

# API
NEXT_PUBLIC_API_URL="http://localhost:3000"
API_PORT=3000

# Feature Flags
ENABLE_PERSONALIZATION=true
ENABLE_AB_TESTING=true
```

## Project Structure

```
apps/
├── data-service/          # Backend personalization engine
│   ├── src/
│   │   ├── services/      # Business logic services
│   │   ├── routes/        # API routes
│   │   ├── engine/        # Segmentation engine
│   │   ├── cache/         # Caching layer
│   │   └── prisma/        # Database schema
│   └── package.json
├── api/                   # WebSocket gateway
│   └── src/gateway/
└── web/                   # Frontend application
    └── src/
        ├── app/
        │   ├── personalization/  # Personalization components
        │   └── admin/            # Admin panel
        └── middleware/           # SSR personalization

docs/                      # Documentation
├── PERSONALIZATION.md     # Complete personalization guide
└── API.md                 # API documentation
```

## Key Components

### Backend Services

1. **ContentPersonalizationService**: Main service for personalization logic
2. **UserSegmentationService**: Manages user segments
3. **RulesEngineService**: Evaluates and applies rules
4. **SegmentationEngine**: Core segment matching logic
5. **PersonalizationAnalyticsService**: Tracks metrics and performance

### Frontend Components

1. **PersonalizedHomepage**: Dynamic homepage layout
2. **PersonalizedNavigation**: Smart navigation menu
3. **PersonalizedPricingDisplay**: Dynamic pricing component
4. **PersonalizedCallToAction**: Smart CTA buttons
5. **PersonalizedContentBlock**: Generic content blocks
6. **PersonalizationPreferences**: User control panel

### Admin Components

1. **RuleBuilder**: Visual interface for creating rules
2. **AnalyticsDashboard**: Performance monitoring
3. **SegmentManager**: Segment management interface

## API Documentation

See [docs/PERSONALIZATION.md](docs/PERSONALIZATION.md) for complete API documentation.

### Quick Example

```typescript
// Get personalization context
const response = await fetch('/api/v1/personalization/context', {
  method: 'POST',
  body: JSON.stringify({
    userId: 'user123',
    contentType: 'homepage',
    locale: 'en'
  })
});

const context = await response.json();
// { segments, appliedRules, personalizedData, theme }
```

## Development

### Running Tests

```bash
# Unit tests
npm test

# Integration tests
npm run test:integration

# E2E tests
npm run test:e2e

# Test coverage
npm run test:coverage
```

### Database Migrations

```bash
# Create a new migration
npm run db:migrate -- --name add_new_field

# Apply migrations
npm run db:migrate

# Reset database (WARNING: deletes all data)
npm run db:reset
```

### Seeding Default Data

```bash
# Seed default segments
npm run seed:segments

# Seed sample rules
npm run seed:rules
```

## Deployment

### Production Build

```bash
# Build all apps
npm run build

# Start production server
npm start
```

### Docker

```bash
# Build Docker image
docker build -t automotive-marketplace .

# Run container
docker run -p 3000:3000 automotive-marketplace
```

### Environment Configuration

Production environment variables:

```env
NODE_ENV=production
DATABASE_URL="postgresql://..."
REDIS_URL="redis://..."
API_URL="https://api.example.com"
```

## Monitoring

### Key Metrics

- Personalization coverage: >80%
- CTR improvement: >20%
- Conversion lift: >8%
- Response time: <100ms (p95)
- Cache hit rate: >85%

### Health Checks

```bash
# Check API health
curl http://localhost:3000/health

# Check database connection
curl http://localhost:3000/health/db

# Check cache status
curl http://localhost:3000/health/cache
```

## Troubleshooting

### Common Issues

1. **Low personalization coverage**
   - Check segment rules
   - Verify user data completeness
   - Review segment evaluation logs

2. **Slow performance**
   - Check cache hit rate
   - Review database indexes
   - Optimize complex rules

3. **Rules not applying**
   - Verify segment membership
   - Check rule priorities
   - Review condition logic

### Debug Mode

Enable detailed logging:

```env
DEBUG=personalization:*
LOG_LEVEL=debug
```

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Code Style

- Follow existing code conventions
- Write tests for new features
- Update documentation
- Run linter before committing

```bash
npm run lint
npm run format
```

## Testing Strategy

### Unit Tests
- Service logic
- Rule evaluation
- Segment matching

### Integration Tests
- API endpoints
- Database operations
- Cache behavior

### E2E Tests
- Complete user flows
- Admin panel functionality
- Real-time updates

## Performance Optimization

### Caching Strategy

- Context cache: 10-minute TTL
- Homepage cache: 30-minute TTL
- Segment cache: 1-hour TTL
- Rule cache: 5-minute TTL

### Database Optimization

- Indexed lookups on user segments
- Composite indexes for common queries
- Materialized views for analytics

## Security

- Input validation on all endpoints
- SQL injection prevention via Prisma
- Rate limiting on API endpoints
- CORS configuration
- Secure WebSocket connections

## License

Proprietary - All rights reserved

## Support

For questions or issues:
- Email: support@example.com
- Slack: #personalization-support
- Documentation: https://docs.example.com

## Roadmap

### Phase 17.4 (Planned)
- Machine learning-based segmentation
- Predictive personalization
- Cross-device tracking
- Advanced A/B testing

### Phase 18 (Future)
- Voice-based personalization
- AR/VR experiences
- IoT integration

## Acknowledgments

Built with:
- Next.js
- Prisma
- PostgreSQL
- Redis
- Socket.io
- TypeScript

---

**Version**: 1.0.0  
**Last Updated**: 2024-01-15  
**Status**: Production Ready

# Quick Start Guide - Dynamic Content Personalization

## Prerequisites

- Node.js 18+ 
- PostgreSQL 14+
- Redis 6+ (optional but recommended)
- npm or yarn

## Setup (5 Minutes)

### 1. Clone and Install

```bash
git clone <repository-url>
cd automotive-marketplace
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env`:
```env
DATABASE_URL="postgresql://user:password@localhost:5432/automotive_marketplace"
REDIS_URL="redis://localhost:6379"
NEXT_PUBLIC_API_URL="http://localhost:3000"
```

### 3. Setup Database

```bash
# Generate Prisma client
npm run db:generate

# Run migrations
npm run db:migrate
```

### 4. Start Development Servers

```bash
# Start all services
npm run dev
```

This will start:
- Data Service API: http://localhost:3000
- Web App: http://localhost:3001
- WebSocket Gateway: http://localhost:3002

## Quick Test (2 Minutes)

### Test 1: Create a User Segment

```bash
curl -X POST http://localhost:3000/api/v1/personalization/segments \
  -H "Content-Type: application/json" \
  -d '{
    "name": "VIP Customers",
    "segmentType": "loyalty",
    "rules": {
      "conditions": [
        {
          "field": "profile.loyaltyTier",
          "operator": "equals",
          "value": "platinum"
        }
      ],
      "logic": "AND",
      "minScore": 0.5
    }
  }'
```

### Test 2: Create a Personalization Rule

```bash
curl -X POST http://localhost:3000/api/v1/personalization/rules \
  -H "Content-Type: application/json" \
  -d '{
    "name": "VIP Homepage Banner",
    "ruleType": "content_swap",
    "conditions": {
      "rules": [],
      "logic": "AND"
    },
    "actions": [
      {
        "type": "replace",
        "target": "hero",
        "value": {
          "title": "Welcome VIP!",
          "subtitle": "Exclusive 15% discount"
        }
      }
    ],
    "targetSegments": [],
    "priority": 10,
    "createdBy": "admin"
  }'
```

### Test 3: Get Personalized Homepage

```bash
curl "http://localhost:3000/api/v1/personalization/homepage?userId=test-user&locale=en"
```

## Using the Frontend

### 1. Open the Web App

Navigate to: http://localhost:3001

### 2. View Personalized Homepage

```tsx
import { PersonalizedHomepage } from '@/app/personalization/PersonalizedHomepage';

function HomePage() {
  return <PersonalizedHomepage userId="user123" locale="en" />;
}
```

### 3. Access Admin Panel

Navigate to: http://localhost:3001/admin/personalization

Features:
- Create and manage rules
- View analytics
- Monitor segment performance

## Example: Complete Flow

```typescript
import { PrismaClient } from '@prisma/client';
import { UserSegmentationService } from './apps/data-service/src/services/user-segmentation.service';
import { ContentPersonalizationService } from './apps/data-service/src/services/content-personalization.service';

const prisma = new PrismaClient();
const segmentationService = new UserSegmentationService(prisma);
const personalizationService = new ContentPersonalizationService(prisma);

// 1. Evaluate user segments
const segments = await segmentationService.evaluateUserSegments('user123');
console.log('User segments:', segments);

// 2. Get personalized homepage
const homepage = await personalizationService.getPersonalizedHomepage('user123');
console.log('Personalized homepage:', homepage);

// 3. Track engagement
await personalizationService.trackMetric('user123', 'homepage', 'views', 1);
```

## Common Commands

```bash
# Development
npm run dev              # Start all services
npm run build            # Build for production
npm run test             # Run tests
npm run lint             # Lint code

# Database
npm run db:generate      # Generate Prisma client
npm run db:migrate       # Run migrations
npm run db:push          # Push schema changes

# Type checking
npm run type-check       # Check TypeScript types
```

## Troubleshooting

### Database Connection Issues

```bash
# Check PostgreSQL is running
psql -U postgres -c "SELECT version();"

# Create database if needed
createdb automotive_marketplace
```

### Port Already in Use

```bash
# Kill process on port 3000
lsof -ti:3000 | xargs kill -9
```

### Prisma Issues

```bash
# Reset Prisma
npx prisma migrate reset
npm run db:generate
```

## Next Steps

1. ✅ System is running
2. Create your first segment via API or Admin Panel
3. Create personalization rules
4. Test with real user data
5. Monitor analytics dashboard
6. Iterate based on metrics

## Resources

- [Full Documentation](./docs/PERSONALIZATION.md)
- [API Reference](./docs/API.md)
- [Implementation Summary](./IMPLEMENTATION_SUMMARY.md)
- [Examples](./examples/personalization-example.ts)

## Need Help?

- Check documentation in `/docs`
- Review example code in `/examples`
- See test files for usage patterns

---

**Ready to personalize! 🚀**

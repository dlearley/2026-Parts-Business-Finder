/**
 * Example: Complete Personalization Flow
 * 
 * This file demonstrates how to use the content personalization system
 * from segment creation to displaying personalized content.
 */

import { PrismaClient } from '@prisma/client';
import { UserSegmentationService } from '../apps/data-service/src/services/user-segmentation.service';
import { RulesEngineService } from '../apps/data-service/src/services/rules-engine.service';
import { ContentPersonalizationService } from '../apps/data-service/src/services/content-personalization.service';

const prisma = new PrismaClient();

async function personalizationExample() {
  const segmentationService = new UserSegmentationService(prisma);
  const rulesEngine = new RulesEngineService(prisma);
  const personalizationService = new ContentPersonalizationService(prisma);

  // Step 1: Create a user segment
  console.log('Step 1: Creating user segment...');
  const vipSegment = await segmentationService.createSegment({
    name: 'VIP Customers',
    description: 'High-value customers with platinum tier',
    segmentType: 'loyalty',
    rules: {
      conditions: [
        {
          field: 'profile.loyaltyTier',
          operator: 'equals',
          value: 'platinum',
          weight: 0.6,
        },
        {
          field: 'profile.lifetimeSpend',
          operator: 'greater_than',
          value: 5000,
          weight: 0.4,
        },
      ],
      logic: 'AND',
      minScore: 0.7,
    },
  });

  console.log('Created segment:', vipSegment.name);

  // Step 2: Evaluate user for segment membership
  console.log('\nStep 2: Evaluating user segments...');
  const userId = 'example-user-id';
  const segmentEvaluation = await segmentationService.evaluateUserSegments(userId);

  console.log('User segments:', segmentEvaluation.segments.map(s => s.segmentName));

  // Step 3: Create a personalization rule
  console.log('\nStep 3: Creating personalization rule...');
  const rule = await rulesEngine.createRule({
    name: 'VIP Homepage Banner',
    description: 'Show exclusive VIP banner on homepage',
    ruleType: 'content_swap',
    conditions: {
      rules: [
        {
          type: 'segment',
          field: 'segments',
          operator: 'array_contains',
          value: vipSegment.id,
        },
      ],
      logic: 'AND',
    },
    actions: [
      {
        type: 'replace',
        target: 'hero',
        value: {
          title: 'Welcome Back, VIP Member!',
          subtitle: 'Enjoy exclusive 15% off on all premium parts',
          cta: 'Shop VIP Deals',
        },
      },
      {
        type: 'insert',
        target: 'vip-exclusive-section',
        value: {
          id: 'vip-perks',
          type: 'perks',
          title: 'Your VIP Benefits',
          items: [
            'Free express shipping',
            'Priority customer support',
            'Early access to new products',
            'Exclusive discounts',
          ],
        },
        metadata: { position: 2 },
      },
    ],
    targetSegments: [vipSegment.id],
    priority: 10,
    createdBy: 'system',
  });

  console.log('Created rule:', rule.name);

  // Step 4: Get personalization context
  console.log('\nStep 4: Getting personalization context...');
  const context = await personalizationService.getPersonalizationContext(
    userId,
    'homepage',
    'en'
  );

  console.log('Applied segments:', context.segments);
  console.log('Applied rules:', context.appliedRules);

  // Step 5: Get personalized homepage
  console.log('\nStep 5: Generating personalized homepage...');
  const homepage = await personalizationService.getPersonalizedHomepage(userId);

  console.log('Homepage sections:', homepage.sections.map((s: any) => ({
    id: s.id,
    title: s.title,
    visible: s.visible,
    order: s.order,
  })));

  // Step 6: Get personalized pricing
  console.log('\nStep 6: Getting personalized pricing...');
  const partIds = ['part-001', 'part-002', 'part-003'];
  const pricing = await personalizationService.getPersonalizedPricing(userId, partIds);

  for (const [partId, priceData] of pricing) {
    console.log(`${partId}:`, {
      original: priceData.basePrice,
      discount: `${priceData.discount}%`,
      final: priceData.finalPrice,
      promotions: priceData.promotions,
    });
  }

  // Step 7: Track metrics
  console.log('\nStep 7: Tracking engagement metrics...');
  await personalizationService.trackMetric(
    userId,
    'homepage',
    'views',
    1,
    { segmentId: vipSegment.id }
  );

  await personalizationService.trackMetric(
    userId,
    'homepage',
    'clicks',
    1,
    { ruleId: rule.id }
  );

  console.log('Metrics tracked successfully');

  // Step 8: Test rule application
  console.log('\nStep 8: Testing rule...');
  const testContext = {
    userId,
    segments: [vipSegment.id],
    profile: { loyaltyTier: 'platinum' },
    preferences: {},
  };

  const testResult = await rulesEngine.testRule(rule.id, testContext);
  console.log('Rule test result:', testResult);

  // Example: Frontend usage
  console.log('\n--- Frontend Example ---');
  console.log(`
  // React Component Example
  import { PersonalizedHomepage } from '@/components/PersonalizedHomepage';
  
  function HomePage({ userId }: { userId: string }) {
    return (
      <div>
        <PersonalizedHomepage userId={userId} locale="en" />
      </div>
    );
  }
  
  // API Call Example
  const response = await fetch('/api/v1/personalization/homepage', {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
    params: {
      userId: '${userId}',
      locale: 'en'
    }
  });
  
  const homepage = await response.json();
  console.log('Personalized homepage:', homepage);
  `);

  // Example: WebSocket usage
  console.log('\n--- WebSocket Example ---');
  console.log(`
  // Client-side WebSocket connection
  import io from 'socket.io-client';
  
  const socket = io('/personalization', {
    query: { userId: '${userId}' }
  });
  
  socket.on('personalization:content-updated', (data) => {
    console.log('Content updated:', data);
    // Refresh personalized content
  });
  
  socket.on('personalization:segment-changed', (data) => {
    console.log('User segments changed:', data.segments);
    // Update UI based on new segments
  });
  `);

  console.log('\nExample completed successfully!');
}

// Run the example
if (require.main === module) {
  personalizationExample()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
}

export { personalizationExample };

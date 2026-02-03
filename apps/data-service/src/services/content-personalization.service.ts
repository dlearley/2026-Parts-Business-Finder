import { PrismaClient } from '@prisma/client';
import { UserSegmentationService } from './user-segmentation.service';
import { RulesEngineService } from './rules-engine.service';
import { PersonalizationCache } from '../cache/personalization.cache';

interface PersonalizationContext {
  userId: string;
  segments: string[];
  appliedRules: string[];
  personalizedData: any;
  theme?: any;
  metadata?: any;
}

interface ContentRequest {
  userId: string;
  contentType: string;
  locale?: string;
  context?: any;
}

export class ContentPersonalizationService {
  private prisma: PrismaClient;
  private segmentationService: UserSegmentationService;
  private rulesEngine: RulesEngineService;
  private cache: PersonalizationCache;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
    this.segmentationService = new UserSegmentationService(prisma);
    this.rulesEngine = new RulesEngineService(prisma);
    this.cache = new PersonalizationCache();
  }

  async getPersonalizationContext(
    userId: string,
    contentType: string,
    locale = 'en'
  ): Promise<PersonalizationContext> {
    const cacheKey = `context:${userId}:${contentType}:${locale}`;
    const cached = await this.cache.get(cacheKey);

    if (cached) {
      return cached;
    }

    const [user, segments, profile, preferences] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId } }),
      this.segmentationService.getUserSegments(userId),
      this.prisma.userProfile.findUnique({ where: { userId } }),
      this.prisma.userPreferences.findUnique({ where: { userId } }),
    ]);

    if (!user) {
      throw new Error(`User ${userId} not found`);
    }

    const segmentIds = segments.map((s) => s.segmentId);

    const userContext = {
      userId,
      segments: segmentIds,
      profile,
      preferences,
      currentPage: contentType,
      deviceType: 'desktop',
      location: profile?.location,
    };

    const ruleResults = await this.rulesEngine.evaluateRules(
      userContext,
      contentType
    );

    const appliedRules = ruleResults.map((r) => r.ruleId);

    const personalizedData = {
      segments: segments,
      rules: ruleResults,
      preferences: preferences,
      theme: await this.getPersonalizedTheme(userId, preferences),
    };

    const context: PersonalizationContext = {
      userId,
      segments: segmentIds,
      appliedRules,
      personalizedData,
      theme: personalizedData.theme,
      metadata: {
        locale,
        timestamp: new Date(),
      },
    };

    await this.cache.set(cacheKey, context, 600);

    return context;
  }

  async getPersonalizedHomepage(userId: string, locale = 'en'): Promise<any> {
    const cacheKey = `homepage:${userId}:${locale}`;
    const cached = await this.cache.get(cacheKey);

    if (cached) {
      return cached;
    }

    const context = await this.getPersonalizationContext(
      userId,
      'homepage',
      locale
    );

    const baseLayout = this.getBaseHomepageLayout();

    const userContext = {
      userId,
      segments: context.segments,
      profile: context.personalizedData.preferences,
      preferences: context.personalizedData.preferences,
    };

    const ruleResults = await this.rulesEngine.evaluateRules(
      userContext,
      'homepage'
    );

    let personalizedLayout = baseLayout;

    for (const ruleResult of ruleResults) {
      personalizedLayout = await this.rulesEngine.applyActions(
        ruleResult.actions,
        personalizedLayout
      );
    }

    await this.trackPersonalizedContent(
      userId,
      'homepage',
      context,
      personalizedLayout,
      ruleResults.map((r) => r.ruleId)
    );

    await this.cache.set(cacheKey, personalizedLayout, 1800);

    return personalizedLayout;
  }

  async personalizeSearchResults(
    userId: string,
    searchQuery: string,
    results: any[],
    filters?: any
  ): Promise<any[]> {
    const context = await this.getPersonalizationContext(userId, 'search');

    const segments = context.segments;

    let reorderedResults = [...results];

    if (segments.includes('frequent_buyer')) {
      reorderedResults.sort((a, b) => {
        if (a.inStock && !b.inStock) return -1;
        if (!a.inStock && b.inStock) return 1;
        return 0;
      });
    }

    if (segments.includes('budget_conscious')) {
      reorderedResults.sort((a, b) => a.price - b.price);
    }

    if (segments.includes('vip_customer')) {
      reorderedResults = reorderedResults.map((result) => ({
        ...result,
        vipDiscount: true,
        discountPercentage: 10,
      }));
    }

    return reorderedResults;
  }

  async getPersonalizedNavigation(userId: string): Promise<any> {
    const cacheKey = `navigation:${userId}`;
    const cached = await this.cache.get(cacheKey);

    if (cached) {
      return cached;
    }

    const existingNav = await this.prisma.personalizedNavigationStructure.findFirst(
      {
        where: {
          userId,
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: 'desc' },
      }
    );

    if (existingNav) {
      await this.cache.set(cacheKey, existingNav, 3600);
      return existingNav;
    }

    const context = await this.getPersonalizationContext(userId, 'navigation');
    const baseMenu = this.getBaseNavigationMenu();

    const segments = context.segments;

    const hiddenItems: string[] = [];
    const promotedItems: string[] = [];

    if (segments.includes('new_user')) {
      promotedItems.push('getting-started', 'popular-parts');
    }

    if (segments.includes('frequent_buyer')) {
      promotedItems.push('my-orders', 'reorder');
    }

    if (segments.includes('toyota_owner')) {
      promotedItems.push('toyota-parts');
    }

    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24);

    const navigation = await this.prisma.personalizedNavigationStructure.create({
      data: {
        userId,
        menuStructure: baseMenu,
        hiddenItems,
        promotedItems,
        customLabels: {},
        expiresAt,
      },
    });

    await this.cache.set(cacheKey, navigation, 3600);

    return navigation;
  }

  async getPersonalizedPricing(
    userId: string,
    partIds: string[]
  ): Promise<Map<string, any>> {
    const context = await this.getPersonalizationContext(userId, 'pricing');
    const segments = context.segments;

    const pricingMap = new Map<string, any>();

    for (const partId of partIds) {
      let basePrice = 100;
      let discount = 0;
      let promotions: string[] = [];

      if (segments.includes('vip_customer')) {
        discount = 15;
        promotions.push('VIP Member Discount');
      } else if (segments.includes('frequent_buyer')) {
        discount = 10;
        promotions.push('Loyalty Discount');
      } else if (segments.includes('new_user')) {
        discount = 5;
        promotions.push('First-Time Buyer Discount');
      }

      if (segments.includes('budget_conscious')) {
        promotions.push('Price Match Guarantee');
      }

      const finalPrice = basePrice * (1 - discount / 100);

      pricingMap.set(partId, {
        basePrice,
        discount,
        finalPrice,
        promotions,
        currency: 'USD',
      });
    }

    return pricingMap;
  }

  async getPersonalizedContentBlocks(
    userId: string,
    blockType: string,
    context?: any
  ): Promise<any[]> {
    const personalizationContext = await this.getPersonalizationContext(
      userId,
      blockType
    );

    const segments = personalizationContext.segments;

    const blocks: any[] = [];

    if (blockType === 'banner') {
      if (segments.includes('new_user')) {
        blocks.push({
          id: 'welcome-banner',
          type: 'banner',
          title: 'Welcome to AutoParts!',
          message: 'Get 10% off your first order',
          cta: 'Shop Now',
          style: 'primary',
        });
      }

      if (segments.includes('vip_customer')) {
        blocks.push({
          id: 'vip-banner',
          type: 'banner',
          title: 'VIP Exclusive Offer',
          message: '15% off all premium parts',
          cta: 'Shop VIP Deals',
          style: 'gold',
        });
      }
    }

    if (blockType === 'recommendations') {
      const recommendations = await this.prisma.recommendation.findMany({
        where: {
          userId,
          expiresAt: { gt: new Date() },
          viewed: false,
        },
        orderBy: { score: 'desc' },
        take: 6,
      });

      blocks.push({
        id: 'recommendations',
        type: 'recommendations',
        items: recommendations,
      });
    }

    return blocks;
  }

  async generatePersonalizedEmail(
    userId: string,
    emailType: string,
    data?: any
  ): Promise<any> {
    const context = await this.getPersonalizationContext(userId, 'email');

    const [user, profile] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId } }),
      this.prisma.userProfile.findUnique({ where: { userId } }),
    ]);

    const segments = context.segments;

    let subject = '';
    let body = '';
    let cta = '';

    if (emailType === 'promotional') {
      if (segments.includes('vip_customer')) {
        subject = `Exclusive VIP Offer for ${profile?.firstName || 'Valued Customer'}`;
        body = 'As a VIP member, enjoy 15% off all orders this week.';
        cta = 'Shop VIP Deals';
      } else if (segments.includes('new_user')) {
        subject = `Welcome ${profile?.firstName || 'to AutoParts'}!`;
        body = 'Start your journey with 10% off your first purchase.';
        cta = 'Get Started';
      } else {
        subject = 'Special Offer Just for You';
        body = 'Check out our latest deals on quality auto parts.';
        cta = 'Shop Now';
      }
    }

    return {
      to: user?.email,
      subject,
      body,
      cta,
      segments: context.segments,
      template: emailType,
    };
  }

  private async getPersonalizedTheme(
    userId: string,
    preferences?: any
  ): Promise<any> {
    if (preferences?.theme) {
      const theme = await this.prisma.contentTheme.findFirst({
        where: {
          name: preferences.theme,
          active: true,
        },
      });

      if (theme) {
        return theme;
      }
    }

    const defaultTheme = await this.prisma.contentTheme.findFirst({
      where: {
        name: 'default',
        active: true,
      },
    });

    return defaultTheme;
  }

  private getBaseHomepageLayout(): any {
    return {
      sections: [
        {
          id: 'hero',
          type: 'hero',
          title: 'Find the Perfect Parts for Your Vehicle',
          subtitle: 'Quality auto parts at competitive prices',
          visible: true,
          order: 0,
        },
        {
          id: 'featured-categories',
          type: 'categories',
          title: 'Shop by Category',
          visible: true,
          order: 1,
        },
        {
          id: 'recommendations',
          type: 'recommendations',
          title: 'Recommended for You',
          visible: true,
          order: 2,
        },
        {
          id: 'deals',
          type: 'deals',
          title: 'Hot Deals',
          visible: true,
          order: 3,
        },
        {
          id: 'popular',
          type: 'popular',
          title: 'Popular Parts',
          visible: true,
          order: 4,
        },
      ],
    };
  }

  private getBaseNavigationMenu(): any {
    return {
      items: [
        { id: 'home', label: 'Home', path: '/' },
        { id: 'shop', label: 'Shop', path: '/shop' },
        { id: 'categories', label: 'Categories', path: '/categories' },
        { id: 'brands', label: 'Brands', path: '/brands' },
        { id: 'deals', label: 'Deals', path: '/deals' },
        { id: 'my-garage', label: 'My Garage', path: '/garage' },
        { id: 'orders', label: 'Orders', path: '/orders' },
      ],
    };
  }

  private async trackPersonalizedContent(
    userId: string,
    contentType: string,
    context: PersonalizationContext,
    layout: any,
    appliedRules: string[]
  ): Promise<void> {
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24);

    await this.prisma.personalizedContent.create({
      data: {
        userId,
        contentType,
        contextData: context.personalizedData,
        personalizedLayout: layout,
        appliedRules,
        appliedSegments: context.segments,
        expiresAt,
      },
    });
  }

  async trackMetric(
    userId: string,
    contentType: string,
    metric: string,
    value: number,
    metadata?: { segmentId?: string; ruleId?: string; variantId?: string }
  ): Promise<void> {
    await this.prisma.personalizationMetric.create({
      data: {
        userId,
        contentType,
        metric,
        value,
        segmentId: metadata?.segmentId,
        ruleId: metadata?.ruleId,
        variantId: metadata?.variantId,
      },
    });
  }
}

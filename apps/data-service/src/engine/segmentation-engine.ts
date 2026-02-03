import { PrismaClient } from '@prisma/client';

interface UserData {
  id: string;
  email: string;
  createdAt: Date;
  profile?: any;
  preferences?: any;
  vehicles?: any[];
  interactions?: any[];
}

interface SegmentRule {
  field: string;
  operator: string;
  value: any;
  weight?: number;
}

interface SegmentRules {
  conditions: SegmentRule[];
  logic?: 'AND' | 'OR';
  minScore?: number;
}

interface EvaluationResult {
  matches: boolean;
  score: number;
  matchedConditions: string[];
}

export class SegmentationEngine {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  async evaluateSegment(
    user: UserData,
    segment: { id: string; name: string; segmentType: string; rules: any }
  ): Promise<EvaluationResult> {
    const rules = segment.rules as SegmentRules;
    const conditions = rules.conditions || [];
    const logic = rules.logic || 'AND';
    const minScore = rules.minScore || 0.5;

    const matchedConditions: string[] = [];
    let totalWeight = 0;
    let achievedWeight = 0;

    for (const condition of conditions) {
      const weight = condition.weight || 1;
      totalWeight += weight;

      const matches = await this.evaluateCondition(user, condition);
      if (matches) {
        matchedConditions.push(condition.field);
        achievedWeight += weight;
      }
    }

    const score = totalWeight > 0 ? achievedWeight / totalWeight : 0;

    let matches = false;
    if (logic === 'AND') {
      matches = matchedConditions.length === conditions.length && score >= minScore;
    } else {
      matches = matchedConditions.length > 0 && score >= minScore;
    }

    return {
      matches,
      score,
      matchedConditions,
    };
  }

  private async evaluateCondition(
    user: UserData,
    condition: SegmentRule
  ): Promise<boolean> {
    const { field, operator, value } = condition;

    const actualValue = this.extractFieldValue(user, field);

    if (actualValue === undefined || actualValue === null) {
      return false;
    }

    switch (operator) {
      case 'equals':
        return actualValue === value;
      case 'not_equals':
        return actualValue !== value;
      case 'greater_than':
        return actualValue > value;
      case 'less_than':
        return actualValue < value;
      case 'greater_than_or_equal':
        return actualValue >= value;
      case 'less_than_or_equal':
        return actualValue <= value;
      case 'contains':
        return String(actualValue).includes(String(value));
      case 'not_contains':
        return !String(actualValue).includes(String(value));
      case 'in':
        return Array.isArray(value) && value.includes(actualValue);
      case 'not_in':
        return Array.isArray(value) && !value.includes(actualValue);
      case 'starts_with':
        return String(actualValue).startsWith(String(value));
      case 'ends_with':
        return String(actualValue).endsWith(String(value));
      case 'is_empty':
        return (
          actualValue === null ||
          actualValue === undefined ||
          actualValue === '' ||
          (Array.isArray(actualValue) && actualValue.length === 0)
        );
      case 'is_not_empty':
        return (
          actualValue !== null &&
          actualValue !== undefined &&
          actualValue !== '' &&
          (!Array.isArray(actualValue) || actualValue.length > 0)
        );
      case 'array_contains':
        return Array.isArray(actualValue) && actualValue.includes(value);
      case 'array_length_greater_than':
        return Array.isArray(actualValue) && actualValue.length > value;
      case 'date_before':
        return new Date(actualValue) < new Date(value);
      case 'date_after':
        return new Date(actualValue) > new Date(value);
      case 'date_within_days':
        const daysAgo = new Date();
        daysAgo.setDate(daysAgo.getDate() - value);
        return new Date(actualValue) >= daysAgo;
      default:
        console.warn(`Unknown operator: ${operator}`);
        return false;
    }
  }

  private extractFieldValue(user: UserData, field: string): any {
    const parts = field.split('.');
    let value: any = user;

    for (const part of parts) {
      if (value === null || value === undefined) {
        return undefined;
      }

      if (part === 'interaction_count') {
        return user.interactions?.length || 0;
      }
      if (part === 'vehicle_count') {
        return user.vehicles?.length || 0;
      }
      if (part === 'days_since_signup') {
        const now = new Date();
        const created = new Date(user.createdAt);
        return Math.floor((now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24));
      }
      if (part === 'recent_interaction_count') {
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        return (
          user.interactions?.filter(
            (i: any) => new Date(i.timestamp) >= sevenDaysAgo
          ).length || 0
        );
      }
      if (part === 'purchase_count') {
        return (
          user.interactions?.filter((i: any) => i.interactionType === 'purchase')
            .length || 0
        );
      }
      if (part === 'avg_session_duration') {
        const sessions = user.interactions?.filter(
          (i: any) => i.duration !== null && i.duration !== undefined
        );
        if (!sessions || sessions.length === 0) return 0;
        const total = sessions.reduce((sum: number, i: any) => sum + i.duration, 0);
        return total / sessions.length;
      }
      if (part === 'primary_vehicle_make') {
        const primaryVehicle = user.vehicles?.find((v: any) => v.isPrimary);
        return primaryVehicle?.make;
      }
      if (part === 'primary_vehicle_year') {
        const primaryVehicle = user.vehicles?.find((v: any) => v.isPrimary);
        return primaryVehicle?.year;
      }

      value = value[part];
    }

    return value;
  }

  async createDefaultSegments(): Promise<void> {
    const defaultSegments = [
      {
        name: 'New Users',
        description: 'Users who signed up in the last 30 days',
        segmentType: 'engagement',
        rules: {
          conditions: [
            {
              field: 'days_since_signup',
              operator: 'less_than_or_equal',
              value: 30,
              weight: 1,
            },
          ],
          logic: 'AND',
          minScore: 0.5,
        },
      },
      {
        name: 'Frequent Buyers',
        description: 'Users with 5+ purchases',
        segmentType: 'behavioral',
        rules: {
          conditions: [
            {
              field: 'purchase_count',
              operator: 'greater_than_or_equal',
              value: 5,
              weight: 1,
            },
          ],
          logic: 'AND',
          minScore: 0.5,
        },
      },
      {
        name: 'VIP Customers',
        description: 'Platinum tier loyalty members',
        segmentType: 'loyalty',
        rules: {
          conditions: [
            {
              field: 'profile.loyaltyTier',
              operator: 'equals',
              value: 'platinum',
              weight: 1,
            },
          ],
          logic: 'AND',
          minScore: 0.5,
        },
      },
      {
        name: 'High Engagement',
        description: 'Users with 10+ interactions in the last 7 days',
        segmentType: 'engagement',
        rules: {
          conditions: [
            {
              field: 'recent_interaction_count',
              operator: 'greater_than_or_equal',
              value: 10,
              weight: 1,
            },
          ],
          logic: 'AND',
          minScore: 0.5,
        },
      },
      {
        name: 'Mobile Users',
        description: 'Primary mobile device users',
        segmentType: 'channel',
        rules: {
          conditions: [
            {
              field: 'preferences.theme',
              operator: 'is_not_empty',
              value: null,
              weight: 1,
            },
          ],
          logic: 'AND',
          minScore: 0.5,
        },
      },
      {
        name: 'Toyota Owners',
        description: 'Users with Toyota as primary vehicle',
        segmentType: 'demographic',
        rules: {
          conditions: [
            {
              field: 'primary_vehicle_make',
              operator: 'equals',
              value: 'Toyota',
              weight: 1,
            },
          ],
          logic: 'AND',
          minScore: 0.5,
        },
      },
      {
        name: 'Budget Conscious',
        description: 'Users preferring lower price ranges',
        segmentType: 'behavioral',
        rules: {
          conditions: [
            {
              field: 'preferences.priceRangePreference',
              operator: 'is_not_empty',
              value: null,
              weight: 1,
            },
          ],
          logic: 'AND',
          minScore: 0.5,
        },
      },
    ];

    for (const segment of defaultSegments) {
      try {
        await this.prisma.userSegment.upsert({
          where: { name: segment.name },
          update: {},
          create: segment,
        });
      } catch (error) {
        console.error(`Failed to create segment ${segment.name}:`, error);
      }
    }
  }
}

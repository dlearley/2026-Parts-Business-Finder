import { config } from '../config';
import { logger } from '../utils/logger';

export interface UserContext {
  id: string;
  role: string;
  permissions: string[];
  filters?: SecurityFilter[];
}

export interface SecurityFilter {
  field: string;
  values: string[];
  operator?: 'eq' | 'ne' | 'in' | 'not_in';
}

export class RowLevelSecurity {
  private static instance: RowLevelSecurity;

  private constructor() {}

  public static getInstance(): RowLevelSecurity {
    if (!RowLevelSecurity.instance) {
      RowLevelSecurity.instance = new RowLevelSecurity();
    }
    return RowLevelSecurity.instance;
  }

  public buildSecurityFilters(user: UserContext): any[] {
    const filters: any[] = [];

    for (const filter of user.filters || []) {
      filters.push(this.buildFilterClause(filter));
    }

    filters.push(...this.buildRoleBasedFilters(user.role, user.permissions));

    return filters;
  }

  private buildFilterClause(filter: SecurityFilter): any {
    const operator = filter.operator || 'eq';

    switch (operator) {
      case 'eq':
        return { term: { [filter.field]: filter.values[0] } };
      case 'ne':
        return { bool: { must_not: { term: { [filter.field]: filter.values[0] } } } };
      case 'in':
        return { terms: { [filter.field]: filter.values } };
      case 'not_in':
        return { bool: { must_not: { terms: { [filter.field]: filter.values } } } };
      default:
        return { term: { [filter.field]: filter.values[0] } };
    }
  }

  private buildRoleBasedFilters(role: string, permissions: string[]): any[] {
    const filters: any[] = [];

    switch (role) {
      case 'admin':
        break;

      case 'business_user':
        filters.push({
          bool: {
            should: [
              { term: { access_level: 'public' } },
              { term: { suggested_roles: 'business_user' } },
            ],
          },
        });
        break;

      case 'dealer':
        filters.push({
          bool: {
            should: [
              { term: { access_level: 'public' } },
              { term: { suggested_roles: 'dealer' } },
            ],
          },
        });
        break;

      case 'customer':
      default:
        filters.push({ term: { access_level: 'public' } });
        break;
    }

    if (permissions.includes('view_pricing')) {
    } else {
      filters.push({
        bool: {
          must_not: {
            exists: { field: 'price' },
          },
        },
      });
    }

    return filters;
  }

  public sanitizeQuery(query: string): string {
    if (!query) {
      return '';
    }

    return query
      .replace(/[<>]/g, '')
      .replace(/javascript:/gi, '')
      .replace(/on\w+\s*=/gi, '')
      .trim();
  }

  public sanitizeFacetValue(value: any): any {
    if (typeof value === 'string') {
      return value
        .replace(/[<>]/g, '')
        .replace(/["']/g, '')
        .trim();
    }

    if (Array.isArray(value)) {
      return value.map((v) => this.sanitizeFacetValue(v));
    }

    return value;
  }

  public canAccessDocument(user: UserContext, document: any): boolean {
    if (user.role === 'admin') {
      return true;
    }

    const accessLevel = document.access_level || 'public';

    if (accessLevel === 'private' || accessLevel === 'restricted') {
      if (!document.author_id || document.author_id !== user.id) {
        return false;
      }
    }

    if (accessLevel === 'public') {
      return true;
    }

    const suggestedRoles = document.suggested_roles || [];
    if (suggestedRoles.includes(user.role) || suggestedRoles.includes(user.id)) {
      return true;
    }

    return false;
  }

  public applyGDPRDeletion(userId: string): void {
    logger.info('Initiating GDPR deletion for user', { userId });
  }

  public maskSensitiveFields(document: any, user: UserContext): any {
    const masked = { ...document };

    if (user.role !== 'admin') {
      delete masked.internal_notes;
      delete masked.admin_only_fields;
    }

    if (!user.permissions.includes('view_pricing')) {
      delete masked.price;
      delete masked.cost;
    }

    if (!user.permissions.includes('view_contact_info')) {
      delete masked.phone;
      delete masked.email;
    }

    return masked;
  }

  public validateSearchQuery(query: string): { valid: boolean; error?: string } {
    if (!query) {
      return { valid: true };
    }

    if (query.length > 500) {
      return { valid: false, error: 'Query too long (max 500 characters)' };
    }

    const dangerousPatterns = [
      /<script[^>]*>.*?<\/script>/gi,
      /javascript:/gi,
      /on\w+\s*=/gi,
      /<iframe[^>]*>/gi,
      /<object[^>]*>/gi,
      /<embed[^>]*>/gi,
    ];

    for (const pattern of dangerousPatterns) {
      if (pattern.test(query)) {
        return { valid: false, error: 'Query contains potentially dangerous content' };
      }
    }

    return { valid: true };
  }

  public auditLog(action: string, user: UserContext, details: any): void {
    logger.info('Security audit log', {
      action,
      userId: user.id,
      role: user.role,
      timestamp: new Date().toISOString(),
      details,
    });
  }
}

export const rowLevelSecurity = RowLevelSecurity.getInstance();

import { PrismaClient } from '@prisma/client';

interface RuleCondition {
  type: string;
  field: string;
  operator: string;
  value: any;
}

interface RuleAction {
  type: string;
  target: string;
  value: any;
  metadata?: any;
}

interface Rule {
  id: string;
  name: string;
  ruleType: string;
  conditions: { rules: RuleCondition[]; logic: 'AND' | 'OR' };
  actions: RuleAction[];
  targetSegments: string[];
  priority: number;
  active: boolean;
  startDate?: Date;
  endDate?: Date;
}

interface UserContext {
  userId: string;
  segments: string[];
  profile?: any;
  preferences?: any;
  currentPage?: string;
  deviceType?: string;
  location?: any;
  metadata?: any;
}

interface RuleEvaluationResult {
  ruleId: string;
  ruleName: string;
  matched: boolean;
  actions: RuleAction[];
  priority: number;
}

export class RulesEngineService {
  private prisma: PrismaClient;
  private cache: Map<string, Rule[]>;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
    this.cache = new Map();
  }

  async evaluateRules(
    context: UserContext,
    ruleType?: string
  ): Promise<RuleEvaluationResult[]> {
    const rules = await this.getActiveRules(ruleType);
    const results: RuleEvaluationResult[] = [];

    for (const rule of rules) {
      const matched = await this.evaluateRule(rule, context);

      if (matched) {
        results.push({
          ruleId: rule.id,
          ruleName: rule.name,
          matched: true,
          actions: rule.actions,
          priority: rule.priority,
        });
      }
    }

    results.sort((a, b) => b.priority - a.priority);

    return results;
  }

  async evaluateRule(rule: Rule, context: UserContext): Promise<boolean> {
    if (!rule.active) {
      return false;
    }

    const now = new Date();
    if (rule.startDate && now < rule.startDate) {
      return false;
    }
    if (rule.endDate && now > rule.endDate) {
      return false;
    }

    if (
      rule.targetSegments.length > 0 &&
      !rule.targetSegments.some((s) => context.segments.includes(s))
    ) {
      return false;
    }

    const conditions = rule.conditions;
    if (!conditions || !conditions.rules || conditions.rules.length === 0) {
      return true;
    }

    const logic = conditions.logic || 'AND';
    const results: boolean[] = [];

    for (const condition of conditions.rules) {
      const result = this.evaluateCondition(condition, context);
      results.push(result);

      if (logic === 'OR' && result) {
        return true;
      }
      if (logic === 'AND' && !result) {
        return false;
      }
    }

    if (logic === 'AND') {
      return results.every((r) => r);
    } else {
      return results.some((r) => r);
    }
  }

  private evaluateCondition(
    condition: RuleCondition,
    context: UserContext
  ): boolean {
    const { field, operator, value } = condition;

    let actualValue: any;

    if (field.startsWith('context.')) {
      const contextField = field.substring(8);
      actualValue = this.getNestedValue(context, contextField);
    } else if (field.startsWith('profile.')) {
      const profileField = field.substring(8);
      actualValue = this.getNestedValue(context.profile, profileField);
    } else if (field.startsWith('preferences.')) {
      const prefField = field.substring(12);
      actualValue = this.getNestedValue(context.preferences, prefField);
    } else if (field === 'segments') {
      actualValue = context.segments;
    } else {
      actualValue = this.getNestedValue(context, field);
    }

    return this.compareValues(actualValue, operator, value);
  }

  private getNestedValue(obj: any, path: string): any {
    if (!obj) return undefined;

    const keys = path.split('.');
    let value = obj;

    for (const key of keys) {
      if (value === null || value === undefined) {
        return undefined;
      }
      value = value[key];
    }

    return value;
  }

  private compareValues(actual: any, operator: string, expected: any): boolean {
    if (actual === undefined || actual === null) {
      return operator === 'is_empty';
    }

    switch (operator) {
      case 'equals':
        return actual === expected;
      case 'not_equals':
        return actual !== expected;
      case 'greater_than':
        return actual > expected;
      case 'less_than':
        return actual < expected;
      case 'greater_than_or_equal':
        return actual >= expected;
      case 'less_than_or_equal':
        return actual <= expected;
      case 'contains':
        return String(actual).includes(String(expected));
      case 'not_contains':
        return !String(actual).includes(String(expected));
      case 'in':
        return Array.isArray(expected) && expected.includes(actual);
      case 'not_in':
        return Array.isArray(expected) && !expected.includes(actual);
      case 'array_contains':
        return Array.isArray(actual) && actual.includes(expected);
      case 'array_not_contains':
        return Array.isArray(actual) && !actual.includes(expected);
      case 'is_empty':
        return (
          actual === null ||
          actual === undefined ||
          actual === '' ||
          (Array.isArray(actual) && actual.length === 0)
        );
      case 'is_not_empty':
        return (
          actual !== null &&
          actual !== undefined &&
          actual !== '' &&
          (!Array.isArray(actual) || actual.length > 0)
        );
      default:
        console.warn(`Unknown operator: ${operator}`);
        return false;
    }
  }

  async getActiveRules(ruleType?: string): Promise<Rule[]> {
    const cacheKey = ruleType || 'all';

    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    const where: any = { active: true };
    if (ruleType) {
      where.ruleType = ruleType;
    }

    const rules = await this.prisma.contentPersonalizationRule.findMany({
      where,
      orderBy: { priority: 'desc' },
    });

    const typedRules: Rule[] = rules.map((r) => ({
      id: r.id,
      name: r.name,
      ruleType: r.ruleType,
      conditions: r.conditions as any,
      actions: r.actions as any,
      targetSegments: r.targetSegments,
      priority: r.priority,
      active: r.active,
      startDate: r.startDate || undefined,
      endDate: r.endDate || undefined,
    }));

    this.cache.set(cacheKey, typedRules);

    setTimeout(() => this.cache.delete(cacheKey), 5 * 60 * 1000);

    return typedRules;
  }

  async createRule(data: {
    name: string;
    description?: string;
    ruleType: string;
    conditions: any;
    actions: any;
    targetSegments: string[];
    priority?: number;
    startDate?: Date;
    endDate?: Date;
    createdBy: string;
  }): Promise<any> {
    this.cache.clear();

    return this.prisma.contentPersonalizationRule.create({
      data: {
        name: data.name,
        description: data.description,
        ruleType: data.ruleType,
        conditions: data.conditions,
        actions: data.actions,
        targetSegments: data.targetSegments,
        priority: data.priority || 0,
        startDate: data.startDate,
        endDate: data.endDate,
        createdBy: data.createdBy,
        active: true,
      },
    });
  }

  async updateRule(
    ruleId: string,
    data: {
      name?: string;
      description?: string;
      conditions?: any;
      actions?: any;
      targetSegments?: string[];
      priority?: number;
      active?: boolean;
      startDate?: Date;
      endDate?: Date;
    }
  ): Promise<any> {
    this.cache.clear();

    return this.prisma.contentPersonalizationRule.update({
      where: { id: ruleId },
      data,
    });
  }

  async deleteRule(ruleId: string): Promise<void> {
    this.cache.clear();

    await this.prisma.contentTestingVariant.deleteMany({
      where: { ruleId },
    });

    await this.prisma.contentPersonalizationRule.delete({
      where: { id: ruleId },
    });
  }

  async testRule(
    ruleId: string,
    context: UserContext
  ): Promise<{ matched: boolean; actions: RuleAction[] }> {
    const rule = await this.prisma.contentPersonalizationRule.findUnique({
      where: { id: ruleId },
    });

    if (!rule) {
      throw new Error(`Rule ${ruleId} not found`);
    }

    const typedRule: Rule = {
      id: rule.id,
      name: rule.name,
      ruleType: rule.ruleType,
      conditions: rule.conditions as any,
      actions: rule.actions as any,
      targetSegments: rule.targetSegments,
      priority: rule.priority,
      active: rule.active,
      startDate: rule.startDate || undefined,
      endDate: rule.endDate || undefined,
    };

    const matched = await this.evaluateRule(typedRule, context);

    return {
      matched,
      actions: matched ? typedRule.actions : [],
    };
  }

  async applyActions(
    actions: RuleAction[],
    content: any
  ): Promise<any> {
    let modifiedContent = { ...content };

    for (const action of actions) {
      switch (action.type) {
        case 'hide':
          modifiedContent = this.hideElement(modifiedContent, action.target);
          break;
        case 'show':
          modifiedContent = this.showElement(modifiedContent, action.target);
          break;
        case 'replace':
          modifiedContent = this.replaceContent(
            modifiedContent,
            action.target,
            action.value
          );
          break;
        case 'reorder':
          modifiedContent = this.reorderElements(
            modifiedContent,
            action.target,
            action.value
          );
          break;
        case 'highlight':
          modifiedContent = this.highlightElement(
            modifiedContent,
            action.target,
            action.metadata
          );
          break;
        case 'insert':
          modifiedContent = this.insertContent(
            modifiedContent,
            action.target,
            action.value,
            action.metadata
          );
          break;
        default:
          console.warn(`Unknown action type: ${action.type}`);
      }
    }

    return modifiedContent;
  }

  private hideElement(content: any, target: string): any {
    const result = { ...content };
    if (result.sections) {
      result.sections = result.sections.map((section: any) =>
        section.id === target ? { ...section, visible: false } : section
      );
    }
    return result;
  }

  private showElement(content: any, target: string): any {
    const result = { ...content };
    if (result.sections) {
      result.sections = result.sections.map((section: any) =>
        section.id === target ? { ...section, visible: true } : section
      );
    }
    return result;
  }

  private replaceContent(content: any, target: string, value: any): any {
    const result = { ...content };
    if (result.sections) {
      result.sections = result.sections.map((section: any) =>
        section.id === target ? { ...section, ...value } : section
      );
    }
    return result;
  }

  private reorderElements(content: any, target: string, order: string[]): any {
    const result = { ...content };
    if (result.sections) {
      const sectionsMap = new Map(result.sections.map((s: any) => [s.id, s]));
      result.sections = order
        .map((id) => sectionsMap.get(id))
        .filter((s) => s !== undefined);
    }
    return result;
  }

  private highlightElement(content: any, target: string, metadata: any): any {
    const result = { ...content };
    if (result.sections) {
      result.sections = result.sections.map((section: any) =>
        section.id === target
          ? { ...section, highlighted: true, highlightMetadata: metadata }
          : section
      );
    }
    return result;
  }

  private insertContent(
    content: any,
    target: string,
    value: any,
    metadata: any
  ): any {
    const result = { ...content };
    if (result.sections) {
      const position = metadata?.position || 'end';
      if (position === 'start') {
        result.sections = [value, ...result.sections];
      } else if (position === 'end') {
        result.sections = [...result.sections, value];
      } else if (typeof position === 'number') {
        result.sections.splice(position, 0, value);
      }
    }
    return result;
  }
}

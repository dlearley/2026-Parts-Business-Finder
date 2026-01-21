import {
  ClassificationLevel,
  DataCategory,
  SensitivityLevel,
  RegulatoryRequirement,
  ClassificationRule,
  ClassificationRequest,
  ClassificationResult
} from '../../../types/src/data-governance';

export class DataClassificationService {
  private rules: ClassificationRule[];

  constructor(rules?: ClassificationRule[]) {
    this.rules = rules || this.getDefaultRules();
  }

  private getDefaultRules(): ClassificationRule[] {
    return [
      {
        id: 'rule-ssn',
        name: 'Social Security Number Detection',
        pattern: '\\b\\d{3}-?\\d{2}-?\\d{4}\\b',
        classification_level: ClassificationLevel.RESTRICTED,
        sensitivity_level: SensitivityLevel.CRITICAL,
        category: DataCategory.PERSONAL,
        confidence_score: 0.95,
        priority: 1,
        active: true
      },
      {
        id: 'rule-credit-card',
        name: 'Credit Card Number Detection',
        pattern: '\\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13})\\b',
        classification_level: ClassificationLevel.RESTRICTED,
        sensitivity_level: SensitivityLevel.CRITICAL,
        category: DataCategory.FINANCIAL,
        confidence_score: 0.90,
        priority: 1,
        active: true
      },
      {
        id: 'rule-email',
        name: 'Email Address Detection',
        pattern: '\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Z|a-z]{2,}\\b',
        classification_level: ClassificationLevel.CONFIDENTIAL,
        sensitivity_level: SensitivityLevel.HIGH,
        category: DataCategory.PERSONAL,
        confidence_score: 0.98,
        priority: 2,
        active: true
      },
      {
        id: 'rule-phone',
        name: 'Phone Number Detection',
        pattern: '\\b(?:\\+?1[-.]?)?\\(?[0-9]{3}\\)?[-.]?[0-9]{3}[-.]?[0-9]{4}\\b',
        classification_level: ClassificationLevel.CONFIDENTIAL,
        sensitivity_level: SensitivityLevel.HIGH,
        category: DataCategory.PERSONAL,
        confidence_score: 0.85,
        priority: 3,
        active: true
      },
      {
        id: 'rule-iban',
        name: 'IBAN Detection',
        pattern: '\\b[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}\\b',
        classification_level: ClassificationLevel.RESTRICTED,
        sensitivity_level: SensitivityLevel.CRITICAL,
        category: DataCategory.FINANCIAL,
        confidence_score: 0.90,
        priority: 1,
        active: true
      },
      {
        id: 'rule-password',
        name: 'Password Field Detection',
        pattern: '(?i)password|passwd|pwd|secret',
        classification_level: ClassificationLevel.RESTRICTED,
        sensitivity_level: SensitivityLevel.CRITICAL,
        category: DataCategory.TECHNICAL,
        confidence_score: 0.80,
        priority: 1,
        active: true
      },
      {
        id: 'rule-api-key',
        name: 'API Key Detection',
        pattern: '(?i)api[_-]?key|apikey|access[_-]?token',
        classification_level: ClassificationLevel.RESTRICTED,
        sensitivity_level: SensitivityLevel.CRITICAL,
        category: DataCategory.TECHNICAL,
        confidence_score: 0.75,
        priority: 2,
        active: true
      },
      {
        id: 'rule-salary',
        name: 'Salary/Payment Detection',
        pattern: '(?i)salary|wage|payment|invoice|revenue|profit',
        classification_level: ClassificationLevel.CONFIDENTIAL,
        sensitivity_level: SensitivityLevel.HIGH,
        category: DataCategory.FINANCIAL,
        confidence_score: 0.70,
        priority: 3,
        active: true
      },
      {
        id: 'rule-customer-id',
        name: 'Customer ID Detection',
        pattern: '(?i)customer[_-]?id|cust[_-]?id|client[_-]?id',
        classification_level: ClassificationLevel.INTERNAL,
        sensitivity_level: SensitivityLevel.MEDIUM,
        category: DataCategory.CUSTOMER,
        confidence_score: 0.80,
        priority: 4,
        active: true
      },
      {
        id: 'rule-part-number',
        name: 'Part Number Detection',
        pattern: '(?i)part[_-]?number|sku|model[_-]?number',
        classification_level: ClassificationLevel.INTERNAL,
        sensitivity_level: SensitivityLevel.MEDIUM,
        category: DataCategory.OPERATIONAL,
        confidence_score: 0.75,
        priority: 4,
        active: true
      },
      {
        id: 'rule-address',
        name: 'Physical Address Detection',
        pattern: '\\b\\d+\\s+[A-Za-z]+(?:\\s+[A-Za-z]+)*,?\\s*[A-Za-z]+(?:\\s+[A-Za-z]+)?\\s*\\d{5}(?:-\\d{4})?\\b',
        classification_level: ClassificationLevel.CONFIDENTIAL,
        sensitivity_level: SensitivityLevel.HIGH,
        category: DataCategory.PERSONAL,
        confidence_score: 0.75,
        priority: 3,
        active: true
      }
    ];
  }

  classify(request: ClassificationRequest): ClassificationResult {
    const { data, metadata } = request;

    const textContent = this.extractTextContent(data);
    const matchedRules = this.matchRules(textContent, metadata);

    if (matchedRules.length === 0) {
      return {
        classification_level: ClassificationLevel.PUBLIC,
        sensitivity_level: SensitivityLevel.LOW,
        category: DataCategory.OPERATIONAL,
        confidence_score: 0.90,
        rules_matched: [],
        manual_review_required: false
      };
    }

    const topRule = matchedRules[0];
    const highestLevel = this.getHighestClassificationLevel(matchedRules);
    const highestSensitivity = this.getHighestSensitivity(matchedRules);
    const dominantCategory = this.getDominantCategory(matchedRules);
    const averageConfidence = this.calculateAverageConfidence(matchedRules);

    return {
      classification_level: highestLevel,
      sensitivity_level: highestSensitivity,
      category: dominantCategory,
      confidence_score: averageConfidence,
      rules_matched: matchedRules,
      manual_review_required: averageConfidence < 0.80 || topRule.confidence_score < 0.85
    };
  }

  private extractTextContent(data: string | Record<string, unknown>): string {
    if (typeof data === 'string') {
      return data;
    }
    
    const values: string[] = [];
    const flatten = (obj: Record<string, unknown>, prefix = ''): void => {
      for (const [key, value] of Object.entries(obj)) {
        const fullKey = prefix ? `${prefix}.${key}` : key;
        if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
          flatten(value as Record<string, unknown>, fullKey);
        } else if (typeof value === 'string') {
          values.push(`${fullKey}:${value}`);
        }
      }
    };
    
    flatten(data);
    return values.join(' ');
  }

  private matchRules(content: string, metadata?: Record<string, unknown>): ClassificationRule[] {
    const activeRules = this.rules.filter(r => r.active);
    const matches: ClassificationRule[] = [];

    for (const rule of activeRules) {
      let matchFound = false;

      if (rule.pattern) {
        try {
          const regex = new RegExp(rule.pattern, 'gi');
          if (regex.test(content)) {
            matchFound = true;
          }
        } catch (error) {
          console.error(`Invalid regex in rule ${rule.id}:`, error);
        }
      }

      if (metadata && (rule.category || rule.sensitivity_level)) {
        const metadataStr = JSON.stringify(metadata).toLowerCase();
        if (rule.category && metadataStr.includes(rule.category.toLowerCase())) {
          matchFound = true;
        }
        if (rule.sensitivity_level && metadataStr.includes(rule.sensitivity_level.toLowerCase())) {
          matchFound = true;
        }
      }

      if (matchFound) {
        matches.push(rule);
      }
    }

    return matches.sort((a, b) => {
      if (a.priority !== b.priority) {
        return a.priority - b.priority;
      }
      return b.confidence_score - a.confidence_score;
    });
  }

  private getHighestClassificationLevel(rules: ClassificationRule[]): ClassificationLevel {
    const levels = [
      ClassificationLevel.PUBLIC,
      ClassificationLevel.INTERNAL,
      ClassificationLevel.CONFIDENTIAL,
      ClassificationLevel.RESTRICTED
    ];
    
    for (const level of levels.reverse()) {
      if (rules.some(r => r.classification_level === level)) {
        return level;
      }
    }
    return ClassificationLevel.PUBLIC;
  }

  private getHighestSensitivity(rules: ClassificationRule[]): SensitivityLevel {
    const sensitivities = [
      SensitivityLevel.LOW,
      SensitivityLevel.MEDIUM,
      SensitivityLevel.HIGH,
      SensitivityLevel.CRITICAL
    ];
    
    for (const sensitivity of sensitivities.reverse()) {
      if (rules.some(r => r.sensitivity_level === sensitivity)) {
        return sensitivity;
      }
    }
    return SensitivityLevel.LOW;
  }

  private getDominantCategory(rules: ClassificationRule[]): DataCategory {
    const counts: Record<DataCategory, number> = {
      [DataCategory.CUSTOMER]: 0,
      [DataCategory.FINANCIAL]: 0,
      [DataCategory.OPERATIONAL]: 0,
      [DataCategory.TECHNICAL]: 0,
      [DataCategory.PERSONAL]: 0
    };

    for (const rule of rules) {
      if (rule.category) {
        counts[rule.category]++;
      }
    }

    let dominant = DataCategory.OPERATIONAL;
    let maxCount = 0;
    for (const [category, count] of Object.entries(counts)) {
      if (count > maxCount) {
        maxCount = count;
        dominant = category as DataCategory;
      }
    }

    return dominant;
  }

  private calculateAverageConfidence(rules: ClassificationRule[]): number {
    if (rules.length === 0) return 0;
    const sum = rules.reduce((acc, r) => acc + r.confidence_score, 0);
    return sum / rules.length;
  }

  addRule(rule: ClassificationRule): void {
    this.rules.push(rule);
  }

  updateRule(ruleId: string, updates: Partial<ClassificationRule>): boolean {
    const index = this.rules.findIndex(r => r.id === ruleId);
    if (index === -1) return false;
    this.rules[index] = { ...this.rules[index], ...updates };
    return true;
  }

  deleteRule(ruleId: string): boolean {
    const index = this.rules.findIndex(r => r.id === ruleId);
    if (index === -1) return false;
    this.rules.splice(index, 1);
    return true;
  }

  getRules(): ClassificationRule[] {
    return [...this.rules];
  }

  getRegulatoryRequirements(level: ClassificationLevel): RegulatoryRequirement[] {
    switch (level) {
      case ClassificationLevel.RESTRICTED:
        return [RegulatoryRequirement.GDPR, RegulatoryRequirement.CCPA, RegulatoryRequirement.SOC2, RegulatoryRequirement.HIPAA];
      case ClassificationLevel.CONFIDENTIAL:
        return [RegulatoryRequirement.GDPR, RegulatoryRequirement.CCPA, RegulatoryRequirement.SOC2];
      case ClassificationLevel.INTERNAL:
        return [RegulatoryRequirement.SOC2];
      case ClassificationLevel.PUBLIC:
      default:
        return [RegulatoryRequirement.NONE];
    }
  }

  getDefaultRetentionDays(level: ClassificationLevel): number {
    switch (level) {
      case ClassificationLevel.RESTRICTED:
        return 2555; // 7 years
      case ClassificationLevel.CONFIDENTIAL:
        return 1825; // 5 years
      case ClassificationLevel.INTERNAL:
        return 1095; // 3 years
      case ClassificationLevel.PUBLIC:
      default:
        return 365; // 1 year
    }
  }
}

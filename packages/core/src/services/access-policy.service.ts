import {
  ClassificationLevel,
  AccessPolicy,
  PolicyCondition,
  AccessDecision,
  PolicyConditionOperator
} from '../../../types/src/data-governance';

export class AccessPolicyService {
  private policies: AccessPolicy[];

  constructor(policies?: AccessPolicy[]) {
    this.policies = policies || this.getDefaultPolicies();
  }

  private getDefaultPolicies(): AccessPolicy[] {
    return [
      {
        id: 'policy-public',
        name: 'Public Data Access',
        description: 'Allows authenticated users to access public data',
        classification_level: ClassificationLevel.PUBLIC,
        allowed_roles: ['user', 'employee', 'admin'],
        conditions: [],
        active: true,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: 'policy-internal',
        name: 'Internal Data Access',
        description: 'Allows only employees to access internal data',
        classification_level: ClassificationLevel.INTERNAL,
        allowed_roles: ['employee', 'admin'],
        conditions: [],
        active: true,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: 'policy-confidential',
        name: 'Confidential Data Access',
        description: 'Restricted access to specific departments for confidential data',
        classification_level: ClassificationLevel.CONFIDENTIAL,
        allowed_roles: ['admin', 'manager', 'compliance'],
        conditions: [
          {
            field: 'department',
            operator: PolicyConditionOperator.IN,
            value: ['finance', 'hr', 'legal', 'operations'] as string[]
          }
        ],
        active: true,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: 'policy-restricted',
        name: 'Restricted Data Access',
        description: 'Only data owners and compliance officers can access restricted data',
        classification_level: ClassificationLevel.RESTRICTED,
        allowed_roles: ['admin', 'compliance'],
        conditions: [
          {
            field: 'is_data_owner',
            operator: PolicyConditionOperator.EQUALS,
            value: 1
          }
        ],
        field_level_access: {
          'customer_data': ['compliance'],
          'financial_data': ['finance', 'compliance'],
          'personal_data': ['compliance']
        },
        active: true,
        created_at: new Date(),
        updated_at: new Date()
      }
    ];
  }

  checkAccess(
    userRoles: string[],
    classificationLevel: ClassificationLevel,
    context?: Record<string, unknown>
  ): AccessDecision {
    const applicablePolicies = this.policies.filter(
      p => p.active && p.classification_level === classificationLevel
    );

    if (applicablePolicies.length === 0) {
      return {
        allowed: false,
        reason: 'No applicable access policy found'
      };
    }

    for (const policy of applicablePolicies) {
      const decision = this.evaluatePolicy(policy, userRoles, context);
      if (decision.allowed) {
        return decision;
      }
    }

    return {
      allowed: false,
      reason: 'User does not meet access requirements'
    };
  }

  checkFieldAccess(
    policyId: string,
    field: string,
    userRoles: string[]
  ): boolean {
    const policy = this.policies.find(p => p.id === policyId);
    if (!policy || !policy.field_level_access) {
      return false;
    }

    const allowedRoles = policy.field_level_access[field];
    if (!allowedRoles) {
      return false;
    }

    return userRoles.some(role => allowedRoles.includes(role));
  }

  private evaluatePolicy(
    policy: AccessPolicy,
    userRoles: string[],
    context?: Record<string, unknown>
  ): AccessDecision {
    const roleMatch = userRoles.some(role => policy.allowed_roles.includes(role));
    if (!roleMatch) {
      return {
        allowed: false,
        reason: `User roles do not match allowed roles: ${policy.allowed_roles.join(', ')}`
      };
    }

    if (policy.conditions.length > 0) {
      const conditionsMet = this.evaluateConditions(policy.conditions, context);
      if (!conditionsMet) {
        return {
          allowed: false,
          reason: 'Policy conditions not met'
        };
      }
    }

    return {
      allowed: true,
      policy_id: policy.id
    };
  }

  private evaluateConditions(
    conditions: PolicyCondition[],
    context?: Record<string, unknown>
  ): boolean {
    if (!context) return false;

    for (const condition of conditions) {
      const fieldValue = context[condition.field];
      
      switch (condition.operator) {
        case PolicyConditionOperator.EQUALS:
          if (fieldValue !== condition.value) return false;
          break;
        case PolicyConditionOperator.NOT_EQUALS:
          if (fieldValue === condition.value) return false;
          break;
        case PolicyConditionOperator.CONTAINS:
          if (typeof fieldValue === 'string' && !fieldValue.includes(String(condition.value))) {
            return false;
          }
          break;
        case PolicyConditionOperator.IN:
          if (Array.isArray(condition.value) && !condition.value.includes(fieldValue as string)) {
            return false;
          }
          break;
        case PolicyConditionOperator.GREATER_THAN:
          if (typeof fieldValue === 'number' && fieldValue <= (condition.value as number)) {
            return false;
          }
          break;
        case PolicyConditionOperator.LESS_THAN:
          if (typeof fieldValue === 'number' && fieldValue >= (condition.value as number)) {
            return false;
          }
          break;
        default:
          return false;
      }
    }

    return true;
  }

  addPolicy(policy: AccessPolicy): void {
    this.policies.push(policy);
  }

  updatePolicy(policyId: string, updates: Partial<AccessPolicy>): boolean {
    const index = this.policies.findIndex(p => p.id === policyId);
    if (index === -1) return false;
    this.policies[index] = { 
      ...this.policies[index], 
      ...updates,
      updated_at: new Date()
    };
    return true;
  }

  deletePolicy(policyId: string): boolean {
    const index = this.policies.findIndex(p => p.id === policyId);
    if (index === -1) return false;
    this.policies.splice(index, 1);
    return true;
  }

  getPolicies(): AccessPolicy[] {
    return [...this.policies];
  }

  getPolicyById(policyId: string): AccessPolicy | undefined {
    return this.policies.find(p => p.id === policyId);
  }

  getPoliciesByClassificationLevel(level: ClassificationLevel): AccessPolicy[] {
    return this.policies.filter(p => p.classification_level === level && p.active);
  }
}

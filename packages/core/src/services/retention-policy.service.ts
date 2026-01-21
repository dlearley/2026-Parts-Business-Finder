import {
  ClassificationLevel,
  DataCategory,
  RetentionPolicy,
  DeletionMethod
} from '../../../types/src/data-governance';

export class RetentionPolicyService {
  private policies: RetentionPolicy[];

  constructor(policies?: RetentionPolicy[]) {
    this.policies = policies || this.getDefaultPolicies();
  }

  private getDefaultPolicies(): RetentionPolicy[] {
    return [
      {
        id: 'retention-public',
        name: 'Public Data Retention',
        description: '1-year retention for public data with soft delete',
        classification_level: ClassificationLevel.PUBLIC,
        retention_days: 365,
        deletion_method: DeletionMethod.SOFT,
        legal_hold_exempt: false,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: 'retention-internal',
        name: 'Internal Data Retention',
        description: '3-year retention for internal operational data',
        classification_level: ClassificationLevel.INTERNAL,
        retention_days: 1095,
        deletion_method: DeletionMethod.SOFT,
        legal_hold_exempt: false,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: 'retention-confidential',
        name: 'Confidential Data Retention',
        description: '5-year retention for confidential data with hard delete',
        classification_level: ClassificationLevel.CONFIDENTIAL,
        retention_days: 1825,
        deletion_method: DeletionMethod.HARD,
        legal_hold_exempt: false,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: 'retention-restricted',
        name: 'Restricted Data Retention',
        description: '7-year retention for restricted data (GDPR compliance)',
        classification_level: ClassificationLevel.RESTRICTED,
        retention_days: 2555,
        deletion_method: DeletionMethod.HARD,
        legal_hold_exempt: false,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: 'retention-financial',
        name: 'Financial Data Retention',
        description: '7-year retention for financial records (tax compliance)',
        classification_level: ClassificationLevel.CONFIDENTIAL,
        data_category: DataCategory.FINANCIAL,
        retention_days: 2555,
        deletion_method: DeletionMethod.HARD,
        legal_hold_exempt: false,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: 'retention-customer',
        name: 'Customer Data Retention',
        description: '5-year retention for customer data',
        classification_level: ClassificationLevel.CONFIDENTIAL,
        data_category: DataCategory.CUSTOMER,
        retention_days: 1825,
        deletion_method: DeletionMethod.HARD,
        legal_hold_exempt: false,
        created_at: new Date(),
        updated_at: new Date()
      }
    ];
  }

  getRetentionPolicy(
    classificationLevel: ClassificationLevel,
    category?: DataCategory
  ): RetentionPolicy | undefined {
    let policies = this.policies.filter(
      p => p.active !== false && p.classification_level === classificationLevel
    );

    if (category) {
      const categoryPolicies = policies.filter(p => p.data_category === category);
      if (categoryPolicies.length > 0) {
        return categoryPolicies[0];
      }
    }

    return policies[0];
  }

  getRetentionDays(
    classificationLevel: ClassificationLevel,
    category?: DataCategory
  ): number {
    const policy = this.getRetentionPolicy(classificationLevel, category);
    return policy ? policy.retention_days : 365;
  }

  getDeletionMethod(
    classificationLevel: ClassificationLevel,
    category?: DataCategory
  ): DeletionMethod {
    const policy = this.getRetentionPolicy(classificationLevel, category);
    return policy ? policy.deletion_method : DeletionMethod.SOFT;
  }

  isUnderLegalHold(assetId: string, legalHolds: Array<{ asset_ids: string[]; active: boolean }>): boolean {
    for (const hold of legalHolds) {
      if (hold.active && hold.asset_ids.includes(assetId)) {
        return true;
      }
    }
    return false;
  }

  shouldDeleteAsset(
    assetId: string,
    classificationLevel: ClassificationLevel,
    category: DataCategory | undefined,
    createdAt: Date,
    legalHolds: Array<{ asset_ids: string[]; active: boolean }>
  ): boolean {
    if (this.isUnderLegalHold(assetId, legalHolds)) {
      return false;
    }

    const retentionDays = this.getRetentionDays(classificationLevel, category);
    const ageInDays = Math.floor((Date.now() - createdAt.getTime()) / (1000 * 60 * 60 * 24));

    return ageInDays > retentionDays;
  }

  addPolicy(policy: RetentionPolicy): void {
    this.policies.push(policy);
  }

  updatePolicy(policyId: string, updates: Partial<RetentionPolicy>): boolean {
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

  getPolicies(): RetentionPolicy[] {
    return [...this.policies];
  }

  getPolicyById(policyId: string): RetentionPolicy | undefined {
    return this.policies.find(p => p.id === policyId);
  }
}

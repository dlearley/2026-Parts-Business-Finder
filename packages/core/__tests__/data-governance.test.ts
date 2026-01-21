import {
  DataClassificationService,
  AccessPolicyService,
  RetentionPolicyService
} from '../src/services';
import {
  ClassificationLevel,
  DataCategory,
  SensitivityLevel,
  PolicyConditionOperator,
  RegulatoryRequirement
} from '../../../types/src/data-governance';

describe('DataClassificationService', () => {
  let service: DataClassificationService;

  beforeEach(() => {
    service = new DataClassificationService();
  });

  describe('classify', () => {
    it('should classify SSN as restricted', () => {
      const result = service.classify({
        data: 'My SSN is 123-45-6789'
      });

      expect(result.classification_level).toBe(ClassificationLevel.RESTRICTED);
      expect(result.sensitivity_level).toBe(SensitivityLevel.CRITICAL);
      expect(result.category).toBe(DataCategory.PERSONAL);
      expect(result.confidence_score).toBeGreaterThan(0.9);
    });

    it('should classify credit card as restricted', () => {
      const result = service.classify({
        data: 'Card number: 4111111111111111'
      });

      expect(result.classification_level).toBe(ClassificationLevel.RESTRICTED);
      expect(result.sensitivity_level).toBe(SensitivityLevel.CRITICAL);
      expect(result.category).toBe(DataCategory.FINANCIAL);
    });

    it('should classify email as confidential', () => {
      const result = service.classify({
        data: 'Contact me at john.doe@example.com'
      });

      expect(result.classification_level).toBe(ClassificationLevel.CONFIDENTIAL);
      expect(result.sensitivity_level).toBe(SensitivityLevel.HIGH);
      expect(result.category).toBe(DataCategory.PERSONAL);
    });

    it('should classify phone number as confidential', () => {
      const result = service.classify({
        data: 'Call me at (555) 123-4567'
      });

      expect(result.classification_level).toBe(ClassificationLevel.CONFIDENTIAL);
      expect(result.sensitivity_level).toBe(SensitivityLevel.HIGH);
    });

    it('should classify IBAN as restricted', () => {
      const result = service.classify({
        data: 'IBAN: GB82WEST12345698765432'
      });

      expect(result.classification_level).toBe(ClassificationLevel.RESTRICTED);
      expect(result.sensitivity_level).toBe(SensitivityLevel.CRITICAL);
      expect(result.category).toBe(DataCategory.FINANCIAL);
    });

    it('should classify password field as restricted', () => {
      const result = service.classify({
        data: { field_name: 'user_password', value: 'secret123' }
      });

      expect(result.classification_level).toBe(ClassificationLevel.RESTRICTED);
      expect(result.sensitivity_level).toBe(SensitivityLevel.CRITICAL);
    });

    it('should classify API key as restricted', () => {
      const result = service.classify({
        data: { field_name: 'api_key', value: 'sk-1234567890' }
      });

      expect(result.classification_level).toBe(ClassificationLevel.RESTRICTED);
      expect(result.sensitivity_level).toBe(SensitivityLevel.CRITICAL);
    });

    it('should classify salary as confidential', () => {
      const result = service.classify({
        data: 'Annual salary: $75,000'
      });

      expect(result.classification_level).toBe(ClassificationLevel.CONFIDENTIAL);
      expect(result.sensitivity_level).toBe(SensitivityLevel.HIGH);
      expect(result.category).toBe(DataCategory.FINANCIAL);
    });

    it('should classify generic data as public', () => {
      const result = service.classify({
        data: 'This is some generic information about products'
      });

      expect(result.classification_level).toBe(ClassificationLevel.PUBLIC);
      expect(result.sensitivity_level).toBe(SensitivityLevel.LOW);
      expect(result.rules_matched).toHaveLength(0);
    });

    it('should handle object data correctly', () => {
      const result = service.classify({
        data: {
          email: 'test@example.com',
          phone: '555-123-4567',
          notes: 'Some other info'
        }
      });

      expect(result.classification_level).toBe(ClassificationLevel.CONFIDENTIAL);
      expect(result.rules_matched.length).toBeGreaterThan(0);
    });

    it('should return manual review required for low confidence', () => {
      const result = service.classify({
        data: 'Customer information record'
      });

      expect(result.classification_level).toBe(ClassificationLevel.INTERNAL);
      expect(result.confidence_score).toBeGreaterThan(0);
    });
  });

  describe('PII Pattern Detection Accuracy', () => {
    const testCases = [
      { data: 'SSN: 123-45-6789', expected: true, pattern: 'SSN' },
      { data: 'SSN: 123456789', expected: true, pattern: 'SSN' },
      { data: 'SSN: 123 45 6789', expected: true, pattern: 'SSN' },
      { data: 'Credit: 4111111111111111', expected: true, pattern: 'Credit Card' },
      { data: 'Credit: 5111111111111111', expected: true, pattern: 'Credit Card' },
      { data: 'Credit: 341111111111111', expected: true, pattern: 'Credit Card' },
      { data: 'Email: test@example.com', expected: true, pattern: 'Email' },
      { data: 'Phone: (555) 123-4567', expected: true, pattern: 'Phone' },
      { data: 'Phone: 555-123-4567', expected: true, pattern: 'Phone' },
      { data: 'Phone: 555.123.4567', expected: true, pattern: 'Phone' },
      { data: 'IBAN: GB82WEST12345698765432', expected: true, pattern: 'IBAN' },
      { data: 'IBAN: FR7630006000011234567890189', expected: true, pattern: 'IBAN' },
      { data: 'No sensitive data here', expected: false, pattern: 'None' }
    ];

    testCases.forEach(({ data, expected, pattern }) => {
      it(`should ${expected ? 'detect' : 'not detect'} ${pattern}`, () => {
        const result = service.classify({ data });
        const hasPII = result.classification_level !== ClassificationLevel.PUBLIC;
        expect(hasPII).toBe(expected);
      });
    });
  });

  describe('getRegulatoryRequirements', () => {
    it('should return all regulations for restricted data', () => {
      const requirements = service.getRegulatoryRequirements(ClassificationLevel.RESTRICTED);
      expect(requirements).toContain(RegulatoryRequirement.GDPR);
      expect(requirements).toContain(RegulatoryRequirement.CCPA);
      expect(requirements).toContain(RegulatoryRequirement.SOC2);
      expect(requirements).toContain(RegulatoryRequirement.HIPAA);
    });

    it('should return subset for confidential data', () => {
      const requirements = service.getRegulatoryRequirements(ClassificationLevel.CONFIDENTIAL);
      expect(requirements).toContain(RegulatoryRequirement.GDPR);
      expect(requirements).toContain(RegulatoryRequirement.CCPA);
      expect(requirements).toContain(RegulatoryRequirement.SOC2);
      expect(requirements).not.toContain(RegulatoryRequirement.HIPAA);
    });

    it('should return SOC2 for internal data', () => {
      const requirements = service.getRegulatoryRequirements(ClassificationLevel.INTERNAL);
      expect(requirements).toContain(RegulatoryRequirement.SOC2);
    });

    it('should return none for public data', () => {
      const requirements = service.getRegulatoryRequirements(ClassificationLevel.PUBLIC);
      expect(requirements).toContain(RegulatoryRequirement.NONE);
    });
  });

  describe('getDefaultRetentionDays', () => {
    it('should return 7 years for restricted data', () => {
      expect(service.getDefaultRetentionDays(ClassificationLevel.RESTRICTED)).toBe(2555);
    });

    it('should return 5 years for confidential data', () => {
      expect(service.getDefaultRetentionDays(ClassificationLevel.CONFIDENTIAL)).toBe(1825);
    });

    it('should return 3 years for internal data', () => {
      expect(service.getDefaultRetentionDays(ClassificationLevel.INTERNAL)).toBe(1095);
    });

    it('should return 1 year for public data', () => {
      expect(service.getDefaultRetentionDays(ClassificationLevel.PUBLIC)).toBe(365);
    });
  });

  describe('Rule Management', () => {
    it('should add a new rule', () => {
      const initialCount = service.getRules().length;
      service.addRule({
        id: 'test-rule',
        name: 'Test Rule',
        pattern: 'test-pattern',
        classification_level: ClassificationLevel.CONFIDENTIAL,
        confidence_score: 0.8,
        priority: 5,
        active: true
      });
      expect(service.getRules()).toHaveLength(initialCount + 1);
    });

    it('should update an existing rule', () => {
      const updated = service.updateRule('rule-ssn', { active: false });
      expect(updated).toBe(true);
      const rule = service.getRules().find(r => r.id === 'rule-ssn');
      expect(rule?.active).toBe(false);
    });

    it('should delete a rule', () => {
      const initialCount = service.getRules().length;
      const deleted = service.deleteRule('rule-ssn');
      expect(deleted).toBe(true);
      expect(service.getRules()).toHaveLength(initialCount - 1);
    });

    it('should return all rules', () => {
      const rules = service.getRules();
      expect(rules.length).toBeGreaterThan(0);
      expect(rules[0]).toHaveProperty('id');
      expect(rules[0]).toHaveProperty('name');
      expect(rules[0]).toHaveProperty('classification_level');
    });
  });
});

describe('AccessPolicyService', () => {
  let service: AccessPolicyService;

  beforeEach(() => {
    service = new AccessPolicyService();
  });

  describe('checkAccess', () => {
    it('should allow admin access to all levels', () => {
      const levels = [
        ClassificationLevel.PUBLIC,
        ClassificationLevel.INTERNAL,
        ClassificationLevel.CONFIDENTIAL,
        ClassificationLevel.RESTRICTED
      ];

      levels.forEach(level => {
        const decision = service.checkAccess(['admin'], level);
        expect(decision.allowed).toBe(true);
      });
    });

    it('should allow user access to public data only', () => {
      const publicDecision = service.checkAccess(['user'], ClassificationLevel.PUBLIC);
      expect(publicDecision.allowed).toBe(true);

      const internalDecision = service.checkAccess(['user'], ClassificationLevel.INTERNAL);
      expect(internalDecision.allowed).toBe(false);
    });

    it('should allow employee access to public and internal data', () => {
      const publicDecision = service.checkAccess(['employee'], ClassificationLevel.PUBLIC);
      expect(publicDecision.allowed).toBe(true);

      const internalDecision = service.checkAccess(['employee'], ClassificationLevel.INTERNAL);
      expect(internalDecision.allowed).toBe(true);

      const confidentialDecision = service.checkAccess(['employee'], ClassificationLevel.CONFIDENTIAL);
      expect(confidentialDecision.allowed).toBe(false);
    });

    it('should enforce department conditions for confidential data', () => {
      const financeDecision = service.checkAccess(
        ['employee'],
        ClassificationLevel.CONFIDENTIAL,
        { department: 'finance' }
      );
      expect(financeDecision.allowed).toBe(true);

      const hrDecision = service.checkAccess(
        ['employee'],
        ClassificationLevel.CONFIDENTIAL,
        { department: 'hr' }
      );
      expect(hrDecision.allowed).toBe(true);

      const otherDecision = service.checkAccess(
        ['employee'],
        ClassificationLevel.CONFIDENTIAL,
        { department: 'sales' }
      );
      expect(otherDecision.allowed).toBe(false);
    });

    it('should enforce data owner condition for restricted data', () => {
      const ownerDecision = service.checkAccess(
        ['compliance'],
        ClassificationLevel.RESTRICTED,
        { is_data_owner: true }
      );
      expect(ownerDecision.allowed).toBe(true);

      const nonOwnerDecision = service.checkAccess(
        ['compliance'],
        ClassificationLevel.RESTRICTED,
        { is_data_owner: false }
      );
      expect(nonOwnerDecision.allowed).toBe(false);
    });
  });

  describe('checkFieldAccess', () => {
    it('should allow field access for authorized roles', () => {
      const allowed = service.checkFieldAccess('policy-restricted', 'customer_data', ['compliance']);
      expect(allowed).toBe(true);
    });

    it('should deny field access for unauthorized roles', () => {
      const denied = service.checkFieldAccess('policy-restricted', 'customer_data', ['admin']);
      expect(denied).toBe(false);
    });
  });

  describe('Policy Management', () => {
    it('should add a new policy', () => {
      const initialCount = service.getPolicies().length;
      service.addPolicy({
        id: 'test-policy',
        name: 'Test Policy',
        description: 'Test',
        classification_level: ClassificationLevel.PUBLIC,
        allowed_roles: ['test-role'],
        conditions: [],
        active: true,
        created_at: new Date(),
        updated_at: new Date()
      });
      expect(service.getPolicies()).toHaveLength(initialCount + 1);
    });

    it('should update an existing policy', () => {
      const updated = service.updatePolicy('policy-public', { active: false });
      expect(updated).toBe(true);
      const policy = service.getPolicyById('policy-public');
      expect(policy?.active).toBe(false);
    });

    it('should delete a policy', () => {
      const initialCount = service.getPolicies().length;
      const deleted = service.deletePolicy('policy-public');
      expect(deleted).toBe(true);
      expect(service.getPolicies()).toHaveLength(initialCount - 1);
    });

    it('should get policies by classification level', () => {
      const policies = service.getPoliciesByClassificationLevel(ClassificationLevel.PUBLIC);
      expect(policies.length).toBeGreaterThan(0);
      expect(policies.every(p => p.classification_level === ClassificationLevel.PUBLIC)).toBe(true);
    });
  });
});

describe('RetentionPolicyService', () => {
  let service: RetentionPolicyService;

  beforeEach(() => {
    service = new RetentionPolicyService();
  });

  describe('getRetentionPolicy', () => {
    it('should return policy for public data', () => {
      const policy = service.getRetentionPolicy(ClassificationLevel.PUBLIC);
      expect(policy).toBeDefined();
      expect(policy?.retention_days).toBe(365);
      expect(policy?.deletion_method).toBe('soft');
    });

    it('should return policy for internal data', () => {
      const policy = service.getRetentionPolicy(ClassificationLevel.INTERNAL);
      expect(policy).toBeDefined();
      expect(policy?.retention_days).toBe(1095);
    });

    it('should return policy for confidential data', () => {
      const policy = service.getRetentionPolicy(ClassificationLevel.CONFIDENTIAL);
      expect(policy).toBeDefined();
      expect(policy?.retention_days).toBe(1825);
      expect(policy?.deletion_method).toBe('hard');
    });

    it('should return policy for restricted data', () => {
      const policy = service.getRetentionPolicy(ClassificationLevel.RESTRICTED);
      expect(policy).toBeDefined();
      expect(policy?.retention_days).toBe(2555);
      expect(policy?.deletion_method).toBe('hard');
    });

    it('should return category-specific policy when available', () => {
      const policy = service.getRetentionPolicy(ClassificationLevel.CONFIDENTIAL, DataCategory.FINANCIAL);
      expect(policy).toBeDefined();
      expect(policy?.data_category).toBe(DataCategory.FINANCIAL);
      expect(policy?.retention_days).toBe(2555);
    });
  });

  describe('isUnderLegalHold', () => {
    it('should detect asset under legal hold', () => {
      const holds = [
        { asset_ids: ['asset-1', 'asset-2'], active: true }
      ];
      expect(service.isUnderLegalHold('asset-1', holds)).toBe(true);
      expect(service.isUnderLegalHold('asset-3', holds)).toBe(false);
    });

    it('should ignore inactive legal holds', () => {
      const holds = [
        { asset_ids: ['asset-1'], active: false }
      ];
      expect(service.isUnderLegalHold('asset-1', holds)).toBe(false);
    });
  });

  describe('shouldDeleteAsset', () => {
    const oldAssetDate = new Date(Date.now() - 400 * 24 * 60 * 60 * 1000);
    const newAssetDate = new Date();

    it('should delete old public asset', () => {
      const shouldDelete = service.shouldDeleteAsset(
        'asset-1',
        ClassificationLevel.PUBLIC,
        undefined,
        oldAssetDate,
        []
      );
      expect(shouldDelete).toBe(true);
    });

    it('should not delete new asset', () => {
      const shouldDelete = service.shouldDeleteAsset(
        'asset-1',
        ClassificationLevel.PUBLIC,
        undefined,
        newAssetDate,
        []
      );
      expect(shouldDelete).toBe(false);
    });

    it('should not delete asset under legal hold', () => {
      const holds = [{ asset_ids: ['asset-1'], active: true }];
      const shouldDelete = service.shouldDeleteAsset(
        'asset-1',
        ClassificationLevel.PUBLIC,
        undefined,
        oldAssetDate,
        holds
      );
      expect(shouldDelete).toBe(false);
    });
  });

  describe('Policy Management', () => {
    it('should add a new policy', () => {
      const initialCount = service.getPolicies().length;
      service.addPolicy({
        id: 'test-retention',
        name: 'Test Retention',
        description: 'Test',
        classification_level: ClassificationLevel.PUBLIC,
        retention_days: 180,
        deletion_method: 'soft',
        legal_hold_exempt: false,
        created_at: new Date(),
        updated_at: new Date()
      });
      expect(service.getPolicies()).toHaveLength(initialCount + 1);
    });

    it('should update an existing policy', () => {
      const updated = service.updatePolicy('retention-public', { retention_days: 180 });
      expect(updated).toBe(true);
      const policy = service.getPolicyById('retention-public');
      expect(policy?.retention_days).toBe(180);
    });

    it('should delete a policy', () => {
      const initialCount = service.getPolicies().length;
      const deleted = service.deletePolicy('retention-public');
      expect(deleted).toBe(true);
      expect(service.getPolicies()).toHaveLength(initialCount - 1);
    });
  });
});

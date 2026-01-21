export declare enum ClassificationLevel {
    PUBLIC = "public",
    INTERNAL = "internal",
    CONFIDENTIAL = "confidential",
    RESTRICTED = "restricted"
}
export declare enum DataCategory {
    CUSTOMER = "customer",
    FINANCIAL = "financial",
    OPERATIONAL = "operational",
    TECHNICAL = "technical",
    PERSONAL = "personal"
}
export declare enum SensitivityLevel {
    LOW = "low",
    MEDIUM = "medium",
    HIGH = "high",
    CRITICAL = "critical"
}
export declare enum DeletionMethod {
    SOFT = "soft",
    HARD = "hard"
}
export declare enum TransformationType {
    COPY = "copy",
    TRANSFORM = "transform",
    AGGREGATE = "aggregate",
    FILTER = "filter",
    JOIN = "join"
}
export declare enum PolicyConditionOperator {
    EQUALS = "equals",
    NOT_EQUALS = "not_equals",
    CONTAINS = "contains",
    IN = "in",
    GREATER_THAN = "greater_than",
    LESS_THAN = "less_than"
}
export declare enum RegulatoryRequirement {
    GDPR = "gdpr",
    CCPA = "ccpa",
    SOC2 = "soc2",
    HIPAA = "hipaa",
    NONE = "none"
}
export interface DataAsset {
    id: string;
    name: string;
    description: string;
    category: DataCategory;
    owner_id: string;
    classification_level: ClassificationLevel;
    sensitivity_score: number;
    retention_days: number;
    encryption_required: boolean;
    created_at: Date;
    updated_at: Date;
}
export interface DataClassification {
    id: string;
    asset_id: string;
    classification_level: ClassificationLevel;
    sensitivity_level: SensitivityLevel;
    category: DataCategory;
    regulatory_requirements: RegulatoryRequirement[];
    classified_by: string;
    classified_date: Date;
    review_date: Date;
    justification: string;
    confidence_score: number;
    manual_review_required: boolean;
}
export interface DataLineage {
    id: string;
    source_asset_id: string;
    destination_asset_id: string;
    transformation_type: TransformationType;
    purpose: string;
    metadata?: Record<string, unknown>;
    created_at: Date;
}
export interface ClassificationRule {
    id: string;
    name: string;
    pattern?: string;
    category?: DataCategory;
    data_category?: DataCategory;
    sensitivity_level?: SensitivityLevel;
    classification_level: ClassificationLevel;
    confidence_score: number;
    priority: number;
    active: boolean;
}
export interface ClassificationPolicy {
    id: string;
    name: string;
    description: string;
    rules: ClassificationRule[];
    active: boolean;
    created_at: Date;
    updated_at: Date;
}
export interface PolicyCondition {
    field: string;
    operator: PolicyConditionOperator;
    value: string | string[] | number;
}
export interface AccessPolicy {
    id: string;
    name: string;
    description: string;
    classification_level: ClassificationLevel;
    allowed_roles: string[];
    conditions: PolicyCondition[];
    field_level_access?: Record<string, string[]>;
    active: boolean;
    created_at: Date;
    updated_at: Date;
}
export interface RetentionPolicy {
    id: string;
    name: string;
    description: string;
    classification_level: ClassificationLevel;
    data_category?: DataCategory;
    retention_days: number;
    deletion_method: DeletionMethod;
    legal_hold_exempt: boolean;
    active?: boolean;
    created_at: Date;
    updated_at: Date;
}
export interface ClassificationRequest {
    data: string | Record<string, unknown>;
    metadata?: Record<string, unknown>;
}
export interface ClassificationResult {
    classification_level: ClassificationLevel;
    sensitivity_level: SensitivityLevel;
    category: DataCategory;
    confidence_score: number;
    rules_matched: ClassificationRule[];
    manual_review_required: boolean;
}
export interface BatchClassificationRequest {
    assets: Array<{
        id: string;
        name: string;
        data: string | Record<string, unknown>;
        metadata?: Record<string, unknown>;
    }>;
}
export interface BatchClassificationResult {
    total_processed: number;
    classified: number;
    requires_review: number;
    failed: number;
    results: Array<{
        asset_id: string;
        classification: ClassificationResult;
    }>;
}
export interface AccessDecision {
    allowed: boolean;
    reason?: string;
    policy_id?: string;
}
export interface RetentionReport {
    assets_expiring_soon: DataAsset[];
    assets_expired: DataAsset[];
    total_records: number;
    purged_records: number;
    legal_holds: number;
}
export interface ComplianceReport {
    data_inventory: {
        by_level: Record<ClassificationLevel, number>;
        by_category: Record<DataCategory, number>;
        total_assets: number;
    };
    access_violations: number;
    classification_accuracy: number;
    retention_compliance: number;
    generated_at: Date;
}
export interface AuditLog {
    id: string;
    entity_type: 'asset' | 'classification' | 'policy' | 'access';
    entity_id: string;
    action: string;
    user_id: string;
    changes: Record<string, {
        from: unknown;
        to: unknown;
    }>;
    timestamp: Date;
    ip_address?: string;
}
export interface LegalHold {
    id: string;
    asset_ids: string[];
    case_reference: string;
    reason: string;
    hold_date: Date;
    release_date?: Date;
    created_by: string;
    active: boolean;
}
//# sourceMappingURL=data-governance.d.ts.map
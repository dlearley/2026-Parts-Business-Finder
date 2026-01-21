"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RegulatoryRequirement = exports.PolicyConditionOperator = exports.TransformationType = exports.DeletionMethod = exports.SensitivityLevel = exports.DataCategory = exports.ClassificationLevel = void 0;
var ClassificationLevel;
(function (ClassificationLevel) {
    ClassificationLevel["PUBLIC"] = "public";
    ClassificationLevel["INTERNAL"] = "internal";
    ClassificationLevel["CONFIDENTIAL"] = "confidential";
    ClassificationLevel["RESTRICTED"] = "restricted";
})(ClassificationLevel || (exports.ClassificationLevel = ClassificationLevel = {}));
var DataCategory;
(function (DataCategory) {
    DataCategory["CUSTOMER"] = "customer";
    DataCategory["FINANCIAL"] = "financial";
    DataCategory["OPERATIONAL"] = "operational";
    DataCategory["TECHNICAL"] = "technical";
    DataCategory["PERSONAL"] = "personal";
})(DataCategory || (exports.DataCategory = DataCategory = {}));
var SensitivityLevel;
(function (SensitivityLevel) {
    SensitivityLevel["LOW"] = "low";
    SensitivityLevel["MEDIUM"] = "medium";
    SensitivityLevel["HIGH"] = "high";
    SensitivityLevel["CRITICAL"] = "critical";
})(SensitivityLevel || (exports.SensitivityLevel = SensitivityLevel = {}));
var DeletionMethod;
(function (DeletionMethod) {
    DeletionMethod["SOFT"] = "soft";
    DeletionMethod["HARD"] = "hard";
})(DeletionMethod || (exports.DeletionMethod = DeletionMethod = {}));
var TransformationType;
(function (TransformationType) {
    TransformationType["COPY"] = "copy";
    TransformationType["TRANSFORM"] = "transform";
    TransformationType["AGGREGATE"] = "aggregate";
    TransformationType["FILTER"] = "filter";
    TransformationType["JOIN"] = "join";
})(TransformationType || (exports.TransformationType = TransformationType = {}));
var PolicyConditionOperator;
(function (PolicyConditionOperator) {
    PolicyConditionOperator["EQUALS"] = "equals";
    PolicyConditionOperator["NOT_EQUALS"] = "not_equals";
    PolicyConditionOperator["CONTAINS"] = "contains";
    PolicyConditionOperator["IN"] = "in";
    PolicyConditionOperator["GREATER_THAN"] = "greater_than";
    PolicyConditionOperator["LESS_THAN"] = "less_than";
})(PolicyConditionOperator || (exports.PolicyConditionOperator = PolicyConditionOperator = {}));
var RegulatoryRequirement;
(function (RegulatoryRequirement) {
    RegulatoryRequirement["GDPR"] = "gdpr";
    RegulatoryRequirement["CCPA"] = "ccpa";
    RegulatoryRequirement["SOC2"] = "soc2";
    RegulatoryRequirement["HIPAA"] = "hipaa";
    RegulatoryRequirement["NONE"] = "none";
})(RegulatoryRequirement || (exports.RegulatoryRequirement = RegulatoryRequirement = {}));
//# sourceMappingURL=data-governance.js.map
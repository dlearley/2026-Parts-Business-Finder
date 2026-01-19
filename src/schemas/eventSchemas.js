const Joi = require('joi');

// Base event schema
const baseEventSchema = Joi.object({
  event_id: Joi.string().uuid().required(),
  event_type: Joi.string().required(),
  created_at: Joi.date().iso().required(),
  version: Joi.string().default('1.0'),
  data: Joi.object().required()
});

// Parts Finder → CRM Events
const customerCreatedSchema = baseEventSchema.keys({
  event_type: Joi.string().valid('customer.created').required(),
  data: Joi.object({
    customer_id: Joi.string().required(),
    email: Joi.string().email().required(),
    company: Joi.string().required(),
    created_at: Joi.date().iso().required()
  }).required()
});

const customerUpdatedSchema = baseEventSchema.keys({
  event_type: Joi.string().valid('customer.updated').required(),
  data: Joi.object({
    customer_id: Joi.string().required(),
    updated_fields: Joi.array().items(Joi.string()).required(),
    updated_at: Joi.date().iso().required()
  }).required()
});

const searchPerformedSchema = baseEventSchema.keys({
  event_type: Joi.string().valid('search.performed').required(),
  data: Joi.object({
    customer_id: Joi.string().required(),
    query: Joi.string().required(),
    results_count: Joi.number().integer().min(0).required(),
    search_date: Joi.date().iso().required()
  }).required()
});

const searchResultClickedSchema = baseEventSchema.keys({
  event_type: Joi.string().valid('search_result.clicked').required(),
  data: Joi.object({
    customer_id: Joi.string().required(),
    result_id: Joi.string().required(),
    part_number: Joi.string().required(),
    click_time: Joi.date().iso().required()
  }).required()
});

const leadAutoQualifiedSchema = baseEventSchema.keys({
  event_type: Joi.string().valid('lead.auto_qualified').required(),
  data: Joi.object({
    lead_id: Joi.string().required(),
    customer_id: Joi.string().required(),
    email: Joi.string().email().required(),
    company: Joi.string().required(),
    qualification_score: Joi.number().min(0).max(100).required(),
    search_pattern: Joi.object({
      searches_30d: Joi.number().integer().min(0).required(),
      unique_parts: Joi.number().integer().min(0).required(),
      result_clicks: Joi.number().integer().min(0).required(),
      import_count: Joi.number().integer().min(0).default(0)
    }).required(),
    auto_assigned_to: Joi.string().required()
  }).required()
});

const importCompletedSchema = baseEventSchema.keys({
  event_type: Joi.string().valid('import.completed').required(),
  data: Joi.object({
    import_id: Joi.string().required(),
    customer_count: Joi.number().integer().min(0).required(),
    status: Joi.string().valid('completed', 'failed', 'partial').required(),
    created_at: Joi.date().iso().required()
  }).required()
});

const pricingUpdatedSchema = baseEventSchema.keys({
  event_type: Joi.string().valid('pricing.updated').required(),
  data: Joi.object({
    part_id: Joi.string().required(),
    old_price: Joi.number().positive().required(),
    new_price: Joi.number().positive().required(),
    updated_at: Joi.date().iso().required()
  }).required()
});

// CRM → Parts Finder Events
const leadAssignedSchema = baseEventSchema.keys({
  event_type: Joi.string().valid('lead.assigned').required(),
  data: Joi.object({
    lead_id: Joi.string().required(),
    assigned_to: Joi.string().required(),
    assigned_at: Joi.date().iso().required(),
    notes: Joi.string().allow('')
  }).required()
});

const leadContactedSchema = baseEventSchema.keys({
  event_type: Joi.string().valid('lead.contacted').required(),
  data: Joi.object({
    lead_id: Joi.string().required(),
    contact_method: Joi.string().valid('phone', 'email', 'in-person', 'chat').required(),
    contact_date: Joi.date().iso().required(),
    notes: Joi.string().allow('')
  }).required()
});

const leadConvertedSchema = baseEventSchema.keys({
  event_type: Joi.string().valid('lead.converted').required(),
  data: Joi.object({
    lead_id: Joi.string().required(),
    customer_id: Joi.string().required(),
    deal_value: Joi.number().positive().required(),
    converted_at: Joi.date().iso().required()
  }).required()
});

const customerEnrichedSchema = baseEventSchema.keys({
  event_type: Joi.string().valid('customer.enriched').required(),
  data: Joi.object({
    customer_id: Joi.string().required(),
    company_size: Joi.string().valid('small', 'medium', 'large', 'enterprise').required(),
    industry: Joi.string().required(),
    fit_score: Joi.number().min(0).max(100).required()
  }).required()
});

const noteAddedSchema = baseEventSchema.keys({
  event_type: Joi.string().valid('note.added').required(),
  data: Joi.object({
    lead_id: Joi.string().required(),
    note_text: Joi.string().required(),
    added_by: Joi.string().required(),
    created_at: Joi.date().iso().required()
  }).required()
});

const taskCreatedSchema = baseEventSchema.keys({
  event_type: Joi.string().valid('task.created').required(),
  data: Joi.object({
    lead_id: Joi.string().required(),
    task_description: Joi.string().required(),
    due_date: Joi.date().iso().required(),
    assigned_to: Joi.string().required()
  }).required()
});

// Event type registry
const eventSchemas = {
  'customer.created': customerCreatedSchema,
  'customer.updated': customerUpdatedSchema,
  'search.performed': searchPerformedSchema,
  'search_result.clicked': searchResultClickedSchema,
  'lead.auto_qualified': leadAutoQualifiedSchema,
  'import.completed': importCompletedSchema,
  'pricing.updated': pricingUpdatedSchema,
  'lead.assigned': leadAssignedSchema,
  'lead.contacted': leadContactedSchema,
  'lead.converted': leadConvertedSchema,
  'customer.enriched': customerEnrichedSchema,
  'note.added': noteAddedSchema,
  'task.created': taskCreatedSchema
};

// Webhook delivery schema
const webhookDeliverySchema = Joi.object({
  id: Joi.string().uuid().required(),
  webhook_id: Joi.string().required(),
  event_id: Joi.string().uuid().required(),
  event_type: Joi.string().required(),
  delivered_at: Joi.date().iso().required(),
  data: Joi.object().required()
});

// Webhook configuration schema
const webhookConfigSchema = Joi.object({
  id: Joi.string().uuid().required(),
  customer_id: Joi.string().required(),
  url: Joi.string().uri().required(),
  secret: Joi.string().required(),
  events: Joi.array().items(Joi.string()).required(),
  is_active: Joi.boolean().default(true),
  rate_limit: Joi.number().integer().min(0).default(1000),
  timeout_ms: Joi.number().integer().min(1000).max(60000).default(30000),
  created_at: Joi.date().iso().default(() => new Date().toISOString()),
  updated_at: Joi.date().iso().default(() => new Date().toISOString()),
  last_used_at: Joi.date().iso(),
  success_count: Joi.number().integer().min(0).default(0),
  failure_count: Joi.number().integer().min(0).default(0),
  last_failure_at: Joi.date().iso()
});

module.exports = {
  eventSchemas,
  webhookDeliverySchema,
  webhookConfigSchema,
  baseEventSchema
};
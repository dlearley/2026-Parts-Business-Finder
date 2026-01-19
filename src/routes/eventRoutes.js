const express = require('express');
const EventController = require('../controllers/eventController');

const router = express.Router();

// Initialize controller (will be done in the main server)
let eventController;

const setEventController = (controller) => {
  eventController = controller;
};

// Event Management Routes
router.post('/events', (req, res) => eventController.publishEvent(req, res));
router.get('/events', (req, res) => eventController.getEvents(req, res));
router.get('/events/:id', (req, res) => eventController.getEvent(req, res));
router.post('/events/replay', (req, res) => eventController.replayEvents(req, res));

// Event Statistics and Management Routes
router.get('/events/stats', (req, res) => eventController.getEventStats(req, res));
router.post('/events/cleanup', (req, res) => eventController.cleanupEvents(req, res));
router.post('/events/validate/:event_type', (req, res) => eventController.validateEventSchema(req, res));

// Event Types Documentation Route
router.get('/events/types', (req, res) => {
  const eventTypes = Object.keys(require('../schemas/eventSchemas').eventSchemas);
  
  const eventTypeDocs = {
    'Parts Finder → CRM Events': {
      'customer.created': 'New customer registered',
      'customer.updated': 'Customer profile changes',
      'search.performed': 'Customer performs parts search',
      'search_result.clicked': 'Customer clicks search result',
      'lead.auto_qualified': 'System auto-qualifies a lead',
      'import.completed': 'Bulk import completed',
      'pricing.updated': 'Pricing information changed'
    },
    'CRM → Parts Finder Events': {
      'lead.assigned': 'Sales rep assigned to lead',
      'lead.contacted': 'Sales contact made',
      'lead.converted': 'Lead converted to customer',
      'customer.enriched': 'CRM enriches customer data',
      'note.added': 'Sales rep adds note to lead',
      'task.created': 'Task created for lead follow-up'
    }
  };

  res.json({
    message: 'Available event types',
    event_types: eventTypeDocs,
    total_types: eventTypes.length,
    documentation_url: '/docs/webhook-events'
  });
});

module.exports = router;
module.exports.setEventController = setEventController;
const express = require('express');
const WebhookController = require('../controllers/webhookController');
const { validateWebhookPayload } = require('../middleware/webhookAuth');

const router = express.Router();

// Initialize controller (will be done in the main server)
let webhookController;

const setWebhookController = (controller) => {
  webhookController = controller;
};

// Webhook Management Routes
router.post('/webhooks', (req, res) => webhookController.createWebhook(req, res));
router.get('/webhooks', (req, res) => webhookController.getWebhooks(req, res));
router.get('/webhooks/:id', (req, res) => webhookController.getWebhook(req, res));
router.patch('/webhooks/:id', (req, res) => webhookController.updateWebhook(req, res));
router.delete('/webhooks/:id', (req, res) => webhookController.deleteWebhook(req, res));

// Webhook Testing Routes
router.post('/webhooks/:id/test', (req, res) => webhookController.testWebhook(req, res));
router.post('/webhooks/:id/secret/regenerate', (req, res) => webhookController.regenerateSecret(req, res));

// Webhook Delivery Routes
router.get('/webhooks/:id/deliveries', (req, res) => webhookController.getWebhookDeliveries(req, res));
router.get('/webhooks/:id/metrics', (req, res) => webhookController.getWebhookMetrics(req, res));
router.post('/webhooks/:id/deliveries/:deliveryId/retry', (req, res) => webhookController.retryDelivery(req, res));

// Public Webhook Endpoint (for external services to send events to us)
router.post('/webhooks/receive', validateWebhookPayload, (req, res) => {
  // This would handle incoming webhooks from external services
  // For now, just acknowledge the receipt
  res.json({
    message: 'Webhook received successfully',
    webhook_id: req.webhookPayload.id,
    event_id: req.webhookPayload.event_id,
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
module.exports.setWebhookController = setWebhookController;
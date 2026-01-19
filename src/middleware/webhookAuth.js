const crypto = require('crypto');

const webhookAuth = (req, res, next) => {
  const signature = req.headers['x-webhook-signature'];
  const webhookId = req.headers['x-webhook-id'];
  const timestamp = req.headers['x-webhook-timestamp'];

  if (!signature || !webhookId || !timestamp) {
    return res.status(401).json({
      error: 'Missing required headers',
      required: ['X-Webhook-Signature', 'X-Webhook-ID', 'X-Webhook-Timestamp']
    });
  }

  // Verify timestamp (prevent replay attacks)
  const currentTime = Math.floor(Date.now() / 1000);
  const requestTime = parseInt(timestamp);
  if (Math.abs(currentTime - requestTime) > 300) { // 5 minutes tolerance
    return res.status(401).json({
      error: 'Request timestamp too old'
    });
  }

  // For webhook endpoints, we don't verify signature here
  // The signature verification is done in the webhook delivery service
  req.webhookHeaders = {
    signature,
    webhookId,
    timestamp
  };

  next();
};

const validateWebhookPayload = (req, res, next) => {
  try {
    const payload = req.body;
    
    // Basic payload validation
    if (!payload || typeof payload !== 'object') {
      return res.status(400).json({
        error: 'Invalid webhook payload'
      });
    }

    // Required fields for webhook delivery payload
    if (!payload.id || !payload.event_id || !payload.event_type || !payload.data) {
      return res.status(400).json({
        error: 'Missing required fields',
        required: ['id', 'event_id', 'event_type', 'data']
      });
    }

    req.webhookPayload = payload;
    next();
  } catch (error) {
    return res.status(400).json({
      error: 'Invalid JSON payload'
    });
  }
};

const verifyWebhookSignature = (secret) => {
  return (req, res, next) => {
    try {
      const signature = req.headers['x-webhook-signature'];
      const webhookId = req.headers['x-webhook-id'];
      const timestamp = req.headers['x-webhook-timestamp'];
      
      if (!signature || !webhookId || !timestamp) {
        return res.status(401).json({
          error: 'Missing required headers'
        });
      }

      // Recreate signature
      const payload = JSON.stringify(req.body);
      const expectedSignature = crypto
        .createHmac('sha256', secret)
        .update(`${webhookId}.${timestamp}.${payload}`)
        .digest('hex');

      const expectedHeader = `sha256=${expectedSignature}`;
      
      if (signature !== expectedHeader) {
        return res.status(401).json({
          error: 'Invalid signature'
        });
      }

      // Verify timestamp (prevent replay attacks)
      const currentTime = Math.floor(Date.now() / 1000);
      const requestTime = parseInt(timestamp);
      if (Math.abs(currentTime - requestTime) > 300) { // 5 minutes tolerance
        return res.status(401).json({
          error: 'Request timestamp too old'
        });
      }

      next();
    } catch (error) {
      return res.status(401).json({
        error: 'Signature verification failed'
      });
    }
  };
};

module.exports = {
  webhookAuth,
  validateWebhookPayload,
  verifyWebhookSignature
};
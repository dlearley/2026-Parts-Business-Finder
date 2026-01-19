// Simple test to verify imports and basic functionality
const InMemoryDatabase = require('./src/models/database');
const { v4: uuidv4 } = require('uuid');

console.log('Testing InMemoryDatabase...');

try {
  const db = new InMemoryDatabase();
  
  // Test webhook creation
  const webhook = db.createWebhook({
    customer_id: 'test-customer',
    url: 'https://example.com/webhook',
    events: ['customer.created'],
    secret: 'test-secret'
  });
  
  console.log('✓ Webhook created:', webhook.id);
  
  // Test event storage
  const event = db.storeEvent({
    event_id: uuidv4(),
    event_type: 'customer.created',
    created_at: new Date().toISOString(),
    data: { customer_id: 'test-customer' }
  });
  
  console.log('✓ Event stored:', event.id);
  
  // Test delivery storage
  const delivery = db.storeDelivery({
    webhook_id: webhook.id,
    event_id: event.id,
    event_type: 'customer.created',
    payload: event,
    status: 'success'
  });
  
  console.log('✓ Delivery stored:', delivery.id);
  
  // Test retrieval
  const retrievedWebhook = db.getWebhook(webhook.id);
  const retrievedEvent = db.getEvent(event.id);
  const retrievedDelivery = db.getDelivery(delivery.id);
  
  console.log('✓ Retrieved webhook:', retrievedWebhook ? 'success' : 'failed');
  console.log('✓ Retrieved event:', retrievedEvent ? 'success' : 'failed');
  console.log('✓ Retrieved delivery:', retrievedDelivery ? 'success' : 'failed');
  
  console.log('\n🎉 All basic tests passed!');
  
} catch (error) {
  console.error('❌ Test failed:', error.message);
  console.error(error.stack);
  process.exit(1);
}
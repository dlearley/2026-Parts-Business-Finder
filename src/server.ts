import Fastify from 'fastify';
import cors from '@fastify/cors';
import websocket from '@fastify/websocket';
import { get_technical_offers } from '@cto.ai/sdk';
import { dealRoutes } from './routes/deal.routes';
import { connectRedis } from './database/cache';

const PORT = process.env.PORT || 3001;
const fastify = Fastify({
 logger: true,
});

// Register plugins
fastify.register(cors, {
 origin: process.env.CORS_ORIGIN ||'http://localhost:3000',
 credentials: true,
});

fastify.register(websocket);

// Register routes
fastify.register(dealRoutes);

// WebSocket for real-time updates
fastify.register(async fastify => {
 fastify.get('/ws', { websocket: true }, (connection, req) => {
   connection.socket.on('message', (message) => {
     // Echo the message back
     connection.socket.send(`Echo: ${message}`);
   });
   
   // Send welcome message
   connection.socket.send(JSON.stringify({
     type: 'connection',
     message: 'Connected to CRM Pipeline WebSocket',
     timestamp: new Date().toISOString()
   }));
 });
});

// Health check endpoint
fastify.get('/health', async (request, reply) => {
 return { status: 'OK', timestamp: new Date().toISOString() };
});

// Root endpoint
fastify.get('/', async (request, reply) => {
 return {
   message: 'CRM Sales Pipeline API',
   version: '1.0.0',
   endpoints: {
     deals: '/api/v1/crm/deals',
     pipeline: '/api/v1/crm/pipeline/kanban',
     forecast: '/api/v1/crm/forecast',
     websocket: '/ws'
   }
 };
});

// Error handler
fastify.setErrorHandler((error, request, reply) => {
 fastify.log.error(error);
 reply.status(500).send({
   error: 'Internal Server Error',
   message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
  });
});

// 404 handler
fastify.setNotFoundHandler((request, reply) => {
 reply.status(404).send({
   error: 'Not Found',
   message: 'The requested resource was not found'
  });
});

const start = async () => {
 try {
   // Connect to Redis if available
   await connectRedis();
   
   await fastify.listen({ port: Number(PORT), host: '0.0.0.0' });
   console.log(✈ Server listening on port ${PORT}`);
 } catch (err) {
   fastify.log.error(err);
   process.exit(1);
 }
};

// Handle graceful shutdown
process.on('SIGINT', async () => {
 console.log('Received SIGINT, shutting down gracefully...');
 await fastify.close();
 process.exit(0);
});

process.on('SIGTERM', async () => {
 console.log('Received SIGTERM, shutting down gracefully...');
 await fastify.close();
 process.exit(0);
});

start().catch(console.error);
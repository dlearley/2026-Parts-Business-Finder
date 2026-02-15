# WebSocket Infrastructure

## Overview

The WebSocket infrastructure provides real-time bi-directional communication for live updates, notifications, and interactive features. Built on Socket.IO with Redis adapter for horizontal scaling.

## Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   Client 1      │     │   Client 2      │     │   Client N      │
│  (Browser/App)  │     │  (Browser/App)  │     │  (Browser/App)  │
└────────┬────────┘     └────────┬────────┘     └────────┬────────┘
         │                       │                       │
         │ WebSocket             │ WebSocket             │ WebSocket
         └───────────────────────┼───────────────────────┘
                                 │
                    ┌─────────────▼─────────────┐
                    │   Load Balancer (WS)      │
                    │   (sticky sessions)       │
                    └─────────────┬─────────────┘
                                  │
              ┌───────────────────┼───────────────────┐
              │                   │                   │
    ┌─────────▼─────────┐ ┌───────▼────────┐ ┌────────▼────────┐
    │  WebSocket Server │ │ WebSocket      │ │ WebSocket       │
    │  (Node 1)         │ │ Server (Node 2)│ │ Server (Node N) │
    │                   │ │                │ │                 │
    │  ┌─────────────┐  │ │ ┌─────────────┐│ │ ┌─────────────┐ │
    │  │  Socket.IO  │  │ │ │  Socket.IO  ││ │ │  Socket.IO  │ │
    │  └──────┬──────┘  │ │ └──────┬──────┘│ │ └──────┬──────┘ │
    └─────────┼─────────┘ └────────┼────────┘ └────────┼────────┘
              │                    │                   │
              └────────────────────┼───────────────────┘
                                   │
                    ┌───────────────▼───────────────┐
                    │         Redis Pub/Sub         │
                    │     (Adapter & Presence)      │
                    └───────────────────────────────┘
```

## Server Implementation

```javascript
// websocket/server.js
const { Server } = require('socket.io');
const { createAdapter } = require('@socket.io/redis-adapter');
const { createClient } = require('redis');
const jwt = require('jsonwebtoken');

class WebSocketServer {
  constructor(httpServer, options = {}) {
    this.httpServer = httpServer;
    this.options = {
      cors: {
        origin: options.allowedOrigins || ['https://parts-finder.com'],
        methods: ['GET', 'POST'],
        credentials: true
      },
      pingTimeout: 60000,
      pingInterval: 25000,
      transports: ['websocket', 'polling'],
      ...options
    };

    this.io = null;
    this.pubClient = null;
    this.subClient = null;
  }

  async initialize() {
    // Create Socket.IO server
    this.io = new Server(this.httpServer, this.options);

    // Setup Redis adapter for multi-node scaling
    await this.setupRedisAdapter();

    // Setup authentication middleware
    this.setupAuthentication();

    // Setup connection handlers
    this.setupConnectionHandlers();

    console.log('WebSocket server initialized');
  }

  async setupRedisAdapter() {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

    this.pubClient = createClient({ url: redisUrl });
    this.subClient = this.pubClient.duplicate();

    await this.pubClient.connect();
    await this.subClient.connect();

    this.io.adapter(createAdapter(this.pubClient, this.subClient));

    console.log('Redis adapter connected');
  }

  setupAuthentication() {
    this.io.use(async (socket, next) => {
      try {
        const token = socket.handshake.auth.token ||
                      socket.handshake.headers.authorization?.replace('Bearer ', '');

        if (!token) {
          return next(new Error('Authentication error: No token provided'));
        }

        // Validate JWT
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Verify API key
        const apiKey = await this.validateAPIKey(token);

        if (!apiKey) {
          return next(new Error('Authentication error: Invalid API key'));
        }

        // Attach user info to socket
        socket.user = {
          id: apiKey.userId,
          email: apiKey.email,
          organizationId: apiKey.organizationId,
          permissions: apiKey.permissions
        };

        next();
      } catch (error) {
        console.error('Socket authentication error:', error.message);
        next(new Error('Authentication error: ' + error.message));
      }
    });
  }

  async validateAPIKey(token) {
    const { db } = require('../db');

    try {
      const [prefix, keyId, secret] = token.split('_');

      if (prefix !== 'pf' || !keyId) {
        return null;
      }

      const result = await db.query(
        `SELECT ak.*, u.id as user_id, u.email
         FROM api_keys ak
         JOIN users u ON ak.created_by = u.id
         WHERE ak.id = $1 AND ak.is_active = true
         AND (ak.expires_at IS NULL OR ak.expires_at > NOW())`,
        [keyId]
      );

      if (!result || result.length === 0) {
        return null;
      }

      return {
        userId: result[0].user_id,
        email: result[0].email,
        organizationId: result[0].organization_id,
        permissions: result[0].permissions
      };
    } catch (error) {
      console.error('API key validation error:', error);
      return null;
    }
  }

  setupConnectionHandlers() {
    this.io.on('connection', (socket) => {
      const user = socket.user;

      console.log(`User ${user.id} connected (${socket.id})`);

      // Join organization room for org-wide broadcasts
      socket.join(`org:${user.organizationId}`);

      // Setup room subscriptions
      this.setupRoomSubscriptions(socket);

      // Setup event handlers
      this.setupEventHandlers(socket);

      // Handle disconnect
      socket.on('disconnect', (reason) => {
        console.log(`User ${user.id} disconnected (${reason})`);
        this.handleDisconnect(socket);
      });
    });
  }

  setupRoomSubscriptions(socket) {
    const user = socket.user;

    // Subscribe to specific part inventory updates
    socket.on('subscribe:inventory', async (partIds, callback) => {
      try {
        // Verify user has access to these parts
        const { db } = require('../db');
        const accessibleParts = await db.query(
          'SELECT id FROM parts WHERE id = ANY($1) AND organization_id = $2',
          [partIds, user.organizationId]
        );

        const accessibleIds = accessibleParts.map(p => p.id);

        accessibleIds.forEach(partId => {
          socket.join(`inventory:${partId}`);
        });

        if (callback) {
          callback({
            success: true,
            subscribed: accessibleIds,
            skipped: partIds.filter(id => !accessibleIds.includes(id))
          });
        }
      } catch (error) {
        console.error('Subscribe inventory error:', error);
        if (callback) {
          callback({ success: false, error: error.message });
        }
      }
    });

    // Subscribe to part updates
    socket.on('subscribe:parts', async (partIds, callback) => {
      try {
        const { db } = require('../db');
        const accessibleParts = await db.query(
          'SELECT id FROM parts WHERE id = ANY($1) AND organization_id = $2',
          [partIds, user.organizationId]
        );

        const accessibleIds = accessibleParts.map(p => p.id);

        accessibleIds.forEach(partId => {
          socket.join(`part:${partId}`);
        });

        if (callback) {
          callback({
            success: true,
            subscribed: accessibleIds
          });
        }
      } catch (error) {
        console.error('Subscribe parts error:', error);
        if (callback) {
          callback({ success: false, error: error.message });
        }
      }
    });

    // Subscribe to order updates
    socket.on('subscribe:orders', (callback) => {
      socket.join(`orders:${user.organizationId}`);
      if (callback) {
        callback({ success: true });
      }
    });

    // Subscribe to low stock alerts
    socket.on('subscribe:alerts', (callback) => {
      socket.join(`alerts:${user.organizationId}`);
      if (callback) {
        callback({ success: true });
      }
    });

    // Unsubscribe handlers
    socket.on('unsubscribe', (room, callback) => {
      socket.leave(room);
      if (callback) {
        callback({ success: true });
      }
    });
  }

  setupEventHandlers(socket) {
    // Handle client ping
    socket.on('ping', (callback) => {
      if (callback) callback({ time: Date.now() });
    });

    // Handle presence updates (optional)
    socket.on('presence:update', (status) => {
      socket.to(`org:${socket.user.organizationId}`).emit('presence:updated', {
        userId: socket.user.id,
        status
      });
    });
  }

  handleDisconnect(socket) {
    // Cleanup any presence data if implemented
  }

  // Broadcasting methods
  broadcastInventoryUpdate(partId, inventory, organizationId) {
    this.io.to(`inventory:${partId}`).emit('inventory:updated', {
      partId,
      inventory: {
        quantity: inventory.quantity,
        reserved: inventory.reserved,
        available: inventory.available,
        location: inventory.location
      },
      timestamp: Date.now()
    });
  }

  broadcastPartUpdate(part, organizationId) {
    this.io.to(`part:${part.id}`).emit('part:updated', {
      part: {
        id: part.id,
        sku: part.sku,
        name: part.name,
        price: part.price,
        inventory: part.inventory
      },
      timestamp: Date.now()
    });
  }

  broadcastOrderUpdate(order, organizationId) {
    this.io.to(`orders:${organizationId}`).emit('order:updated', {
      order: {
        id: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        total: order.total
      },
      timestamp: Date.now()
    });
  }

  broadcastLowStockAlert(part, currentStock, organizationId) {
    this.io.to(`alerts:${organizationId}`).emit('alert:low_stock', {
      partId: part.id,
      sku: part.sku,
      name: part.name,
      currentStock,
      reorderPoint: part.reorderPoint,
      timestamp: Date.now()
    });
  }

  // Organization-wide broadcast
  broadcastToOrganization(organizationId, event, data) {
    this.io.to(`org:${organizationId}`).emit(event, data);
  }

  // Get connection stats
  async getStats() {
    const sockets = await this.io.fetchSockets();
    const rooms = this.io.sockets.adapter.rooms;

    return {
      totalConnections: sockets.length,
      uniqueUsers: new Set(sockets.map(s => s.user?.id)).size,
      totalRooms: rooms.size
    };
  }

  // Graceful shutdown
  async close() {
    console.log('Closing WebSocket server...');

    // Disconnect all clients
    const sockets = await this.io.fetchSockets();
    sockets.forEach(socket => {
      socket.disconnect(true);
    });

    // Close Redis connections
    if (this.pubClient) await this.pubClient.quit();
    if (this.subClient) await this.subClient.quit();

    // Close Socket.IO server
    this.io.close();

    console.log('WebSocket server closed');
  }
}

module.exports = WebSocketServer;
```

## Client Implementation

### JavaScript/TypeScript Client

```typescript
// sdk/src/realtime.ts
import { io, Socket } from 'socket.io-client';

interface RealtimeConfig {
  apiKey: string;
  endpoint?: string;
  autoConnect?: boolean;
}

interface InventoryUpdate {
  partId: string;
  inventory: {
    quantity: number;
    reserved: number;
    available: number;
    location?: string;
  };
  timestamp: number;
}

interface PartUpdate {
  part: {
    id: string;
    sku: string;
    name: string;
    price?: number;
  };
  timestamp: number;
}

interface OrderUpdate {
  order: {
    id: string;
    orderNumber: string;
    status: string;
    total: number;
  };
  timestamp: number;
}

export class RealtimeClient {
  private socket: Socket | null = null;
  private config: RealtimeConfig;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  constructor(config: RealtimeConfig) {
    this.config = {
      endpoint: 'wss://api.parts-finder.com',
      autoConnect: true,
      ...config
    };

    if (this.config.autoConnect) {
      this.connect();
    }
  }

  connect(): void {
    if (this.socket?.connected) {
      return;
    }

    this.socket = io(this.config.endpoint!, {
      auth: {
        token: this.config.apiKey
      },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: this.maxReconnectAttempts,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000
    });

    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('Connected to realtime updates');
      this.reconnectAttempts = 0;
    });

    this.socket.on('connect_error', (error) => {
      console.error('Connection error:', error.message);
      this.reconnectAttempts++;

      if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        console.error('Max reconnection attempts reached');
        this.socket?.disconnect();
      }
    });

    this.socket.on('disconnect', (reason) => {
      console.log('Disconnected:', reason);
    });

    this.socket.on('error', (error) => {
      console.error('Socket error:', error);
    });

    // Re-subscribe to rooms on reconnect
    this.socket.on('reconnect', () => {
      console.log('Reconnected, restoring subscriptions...');
      this.restoreSubscriptions();
    });
  }

  private subscriptions = new Map<string, Set<string>>();

  private restoreSubscriptions(): void {
    // Restore previous subscriptions after reconnect
    this.subscriptions.forEach((ids, type) => {
      if (type === 'inventory') {
        this.subscribeToInventory(Array.from(ids));
      } else if (type === 'parts') {
        this.subscribeToParts(Array.from(ids));
      }
    });
  }

  // Subscribe to inventory updates for specific parts
  async subscribeToInventory(partIds: string[]): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.socket?.connected) {
        reject(new Error('Not connected'));
        return;
      }

      this.socket.emit('subscribe:inventory', partIds, (response: any) => {
        if (response.success) {
          this.subscriptions.set('inventory', new Set([
            ...(this.subscriptions.get('inventory') || []),
            ...response.subscribed
          ]));
          resolve();
        } else {
          reject(new Error(response.error));
        }
      });
    });
  }

  // Subscribe to part updates
  async subscribeToParts(partIds: string[]): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.socket?.connected) {
        reject(new Error('Not connected'));
        return;
      }

      this.socket.emit('subscribe:parts', partIds, (response: any) => {
        if (response.success) {
          this.subscriptions.set('parts', new Set([
            ...(this.subscriptions.get('parts') || []),
            ...response.subscribed
          ]));
          resolve();
        } else {
          reject(new Error(response.error));
        }
      });
    });
  }

  // Subscribe to order updates
  async subscribeToOrders(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.socket?.connected) {
        reject(new Error('Not connected'));
        return;
      }

      this.socket.emit('subscribe:orders', (response: any) => {
        if (response.success) {
          this.subscriptions.set('orders', new Set(['all']));
          resolve();
        } else {
          reject(new Error(response.error));
        }
      });
    });
  }

  // Subscribe to alerts
  async subscribeToAlerts(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.socket?.connected) {
        reject(new Error('Not connected'));
        return;
      }

      this.socket.emit('subscribe:alerts', (response: any) => {
        if (response.success) {
          this.subscriptions.set('alerts', new Set(['all']));
          resolve();
        } else {
          reject(new Error(response.error));
        }
      });
    });
  }

  // Event listeners
  onInventoryUpdate(callback: (update: InventoryUpdate) => void): void {
    this.socket?.on('inventory:updated', callback);
  }

  onPartUpdate(callback: (update: PartUpdate) => void): void {
    this.socket?.on('part:updated', callback);
  }

  onOrderUpdate(callback: (update: OrderUpdate) => void): void {
    this.socket?.on('order:updated', callback);
  }

  onLowStockAlert(callback: (alert: any) => void): void {
    this.socket?.on('alert:low_stock', callback);
  }

  // Remove listeners
  offInventoryUpdate(callback: (update: InventoryUpdate) => void): void {
    this.socket?.off('inventory:updated', callback);
  }

  offPartUpdate(callback: (update: PartUpdate) => void): void {
    this.socket?.off('part:updated', callback);
  }

  offOrderUpdate(callback: (update: OrderUpdate) => void): void {
    this.socket?.off('order:updated', callback);
  }

  // Unsubscribe
  async unsubscribe(room: string): Promise<void> {
    return new Promise((resolve) => {
      this.socket?.emit('unsubscribe', room, () => resolve());
    });
  }

  // Check connection status
  isConnected(): boolean {
    return this.socket?.connected || false;
  }

  // Disconnect
  disconnect(): void {
    this.socket?.disconnect();
    this.subscriptions.clear();
  }
}
```

## React Hook

```typescript
// sdk/src/hooks/useRealtime.ts
import { useEffect, useRef, useState, useCallback } from 'react';
import { RealtimeClient } from '../realtime';

interface UseRealtimeOptions {
  apiKey: string;
  endpoint?: string;
  autoConnect?: boolean;
}

export function useRealtime(options: UseRealtimeOptions) {
  const clientRef = useRef<RealtimeClient | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    clientRef.current = new RealtimeClient({
      ...options,
      autoConnect: false
    });

    const client = clientRef.current;

    // Listen for connection status
    const checkConnection = setInterval(() => {
      setIsConnected(client.isConnected());
    }, 1000);

    if (options.autoConnect !== false) {
      client.connect();
    }

    return () => {
      clearInterval(checkConnection);
      client.disconnect();
    };
  }, [options.apiKey, options.endpoint]);

  const subscribeToInventory = useCallback(async (partIds: string[]) => {
    return clientRef.current?.subscribeToInventory(partIds);
  }, []);

  const subscribeToParts = useCallback(async (partIds: string[]) => {
    return clientRef.current?.subscribeToParts(partIds);
  }, []);

  const subscribeToOrders = useCallback(async () => {
    return clientRef.current?.subscribeToOrders();
  }, []);

  const onInventoryUpdate = useCallback((callback: any) => {
    clientRef.current?.onInventoryUpdate(callback);
    return () => clientRef.current?.offInventoryUpdate(callback);
  }, []);

  const onPartUpdate = useCallback((callback: any) => {
    clientRef.current?.onPartUpdate(callback);
    return () => clientRef.current?.offPartUpdate(callback);
  }, []);

  const onOrderUpdate = useCallback((callback: any) => {
    clientRef.current?.onOrderUpdate(callback);
  }, []);

  return {
    isConnected,
    subscribeToInventory,
    subscribeToParts,
    subscribeToOrders,
    onInventoryUpdate,
    onPartUpdate,
    onOrderUpdate
  };
}
```

## Usage Example

```typescript
// React component example
import { useRealtime } from '@partsfinder/sdk';
import { useEffect, useState } from 'react';

function InventoryMonitor({ partIds }: { partIds: string[] }) {
  const [inventory, setInventory] = useState<Record<string, any>>({});

  const {
    isConnected,
    subscribeToInventory,
    onInventoryUpdate
  } = useRealtime({
    apiKey: process.env.REACT_APP_API_KEY!
  });

  useEffect(() => {
    // Subscribe to inventory updates
    subscribeToInventory(partIds);

    // Listen for updates
    const unsubscribe = onInventoryUpdate((update) => {
      setInventory(prev => ({
        ...prev,
        [update.partId]: update.inventory
      }));
    });

    return () => {
      unsubscribe?.();
    };
  }, [partIds]);

  return (
    <div>
      <div className={`status ${isConnected ? 'green' : 'red'}`}>
        {isConnected ? '● Connected' : '● Disconnected'}
      </div>
      {Object.entries(inventory).map(([partId, inv]) => (
        <div key={partId}>
          Part {partId}: {inv.available} available
        </div>
      ))}
    </div>
  );
}
```

## Deployment

### Kubernetes Configuration

```yaml
# k8s/websocket.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: websocket-server
  namespace: platform
spec:
  replicas: 3
  selector:
    matchLabels:
      app: websocket-server
  template:
    metadata:
      labels:
        app: websocket-server
    spec:
      containers:
      - name: websocket
        image: parts-finder/websocket:latest
        ports:
        - containerPort: 3001
        env:
        - name: REDIS_URL
          value: redis://redis:6379
        - name: JWT_SECRET
          valueFrom:
            secretKeyRef:
              name: api-secrets
              key: jwt-secret
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"
---
apiVersion: v1
kind: Service
metadata:
  name: websocket-service
  namespace: platform
  annotations:
    service.beta.kubernetes.io/aws-load-balancer-type: nlb
    service.beta.kubernetes.io/aws-load-balancer-scheme: internet-facing
spec:
  type: LoadBalancer
  selector:
    app: websocket-server
  ports:
  - port: 443
    targetPort: 3001
    protocol: TCP
```

## Monitoring

| Metric | Description | Alert |
|--------|-------------|-------|
| connections_total | Total active connections | > 10,000 |
| connections_per_node | Connections per server node | > 5,000 |
| message_rate | Messages per second | Anomaly |
| latency_ms | Average message latency | p99 > 100ms |
| error_rate | Connection errors | > 1% |

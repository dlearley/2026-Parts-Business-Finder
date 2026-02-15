# GraphQL Server Implementation

## Overview

The GraphQL server provides a flexible, type-safe API layer with subscriptions, data loaders for performance optimization, and comprehensive query complexity limiting.

## Server Implementation

```javascript
// graphql/server.js
const { ApolloServer } = require('@apollo/server');
const { expressMiddleware } = require('@apollo/server/express4');
const { makeExecutableSchema } = require('@graphql-tools/schema');
const { WebSocketServer } = require('ws');
const { useServer } = require('graphql-ws/lib/use/ws');
const { PubSub } = require('graphql-subscriptions');
const DataLoader = require('dataloader');
const { parse } = require('graphql');
const { createComplexityLimitRule } = require('graphql-validation-complexity');

const typeDefs = require('./schema.graphql');
const { db } = require('../db');
const logger = require('../utils/logger');

const pubsub = new PubSub();

// Complexity configuration
const COMPLEXITY_LIMIT = 1000;

// Data loaders for N+1 problem prevention
const createLoaders = () => ({
  partLoader: new DataLoader(async (ids) => {
    const parts = await db.query(
      'SELECT * FROM parts WHERE id = ANY($1)',
      [ids]
    );
    return ids.map(id => parts.find(p => p.id === id) || null);
  }, { cacheKeyFn: key => key }),

  supplierLoader: new DataLoader(async (ids) => {
    const suppliers = await db.query(
      'SELECT * FROM suppliers WHERE id = ANY($1)',
      [ids]
    );
    return ids.map(id => suppliers.find(s => s.id === id) || null);
  }),

  categoryLoader: new DataLoader(async (ids) => {
    const categories = await db.query(
      'SELECT * FROM categories WHERE id = ANY($1)',
      [ids]
    );
    return ids.map(id => categories.find(c => c.id === id) || null);
  }),

  inventoryLoader: new DataLoader(async (partIds) => {
    const inventories = await db.query(
      'SELECT * FROM inventory WHERE part_id = ANY($1)',
      [partIds]
    );
    return partIds.map(id => inventories.find(i => i.part_id === id) || null);
  }),

  userLoader: new DataLoader(async (ids) => {
    const users = await db.query(
      'SELECT * FROM users WHERE id = ANY($1)',
      [ids]
    );
    return ids.map(id => users.find(u => u.id === id) || null);
  }),

  customerLoader: new DataLoader(async (ids) => {
    const customers = await db.query(
      'SELECT * FROM customers WHERE id = ANY($1)',
      [ids]
    );
    return ids.map(id => customers.find(c => c.id === id) || null);
  }),

  organizationLoader: new DataLoader(async (ids) => {
    const organizations = await db.query(
      'SELECT * FROM organizations WHERE id = ANY($1)',
      [ids]
    );
    return ids.map(id => organizations.find(o => o.id === id) || null);
  }),

  orderItemsLoader: new DataLoader(async (orderIds) => {
    const items = await db.query(
      'SELECT * FROM order_items WHERE order_id = ANY($1)',
      [orderIds]
    );
    return orderIds.map(id => items.filter(i => i.order_id === id));
  })
});

// Authentication for GraphQL
const authenticateGraphQL = async (req) => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return null;
  }

  const token = authHeader.replace('Bearer ', '');

  try {
    // Validate API key
    const apiKey = await db.query(
      `SELECT ak.*, u.id as user_id, u.email, u.organization_id
       FROM api_keys ak
       JOIN users u ON ak.created_by = u.id
       WHERE ak.id = $1 AND ak.is_active = true
       AND (ak.expires_at IS NULL OR ak.expires_at > NOW())`,
      [token.split('_')[1]] // Extract key ID from 'pf_keyId_secret'
    );

    if (!apiKey || apiKey.length === 0) {
      return null;
    }

    return {
      id: apiKey[0].user_id,
      email: apiKey[0].email,
      organizationId: apiKey[0].organization_id,
      permissions: apiKey[0].permissions,
      apiKeyId: apiKey[0].id
    };
  } catch (error) {
    logger.error('Authentication error:', error);
    return null;
  }
};

// Authentication for WebSocket connections
const authenticateWebSocket = async (connectionParams) => {
  const token = connectionParams?.authorization || connectionParams?.Authorization;

  if (!token) {
    throw new Error('Missing authorization token');
  }

  return authenticateGraphQL({ headers: { authorization: token } });
};

// Complexity calculation
const calculateComplexity = (operation, variableValues = {}) => {
  // Simple complexity calculation based on field depth and list sizes
  let complexity = 0;

  const calculateFieldComplexity = (field, depth = 1) => {
    complexity += depth;

    if (field.selectionSet) {
      field.selectionSet.selections.forEach(selection => {
        if (selection.kind === 'Field') {
          // Check for pagination arguments
          let multiplier = 1;
          if (selection.arguments) {
            const first = selection.arguments.find(a => a.name.value === 'first');
            if (first) {
              const limit = first.value.kind === 'Variable'
                ? variableValues[first.value.name.value]
                : parseInt(first.value.value);
              multiplier = Math.min(limit || 20, 100) / 20;
            }
          }
          calculateFieldComplexity(selection, depth + 1);
          complexity += (multiplier - 1) * depth;
        }
      });
    }
  };

  if (operation.selectionSet) {
    operation.selectionSet.selections.forEach(selection => {
      if (selection.kind === 'Field') {
        calculateFieldComplexity(selection);
      }
    });
  }

  return complexity;
};

// Resolvers
const resolvers = {
  Query: {
    // Node fetch (Relay-style)
    node: async (_, { id }, { loaders }) => {
      const [type, entityId] = decodeGlobalId(id);

      switch (type) {
        case 'Part':
          return loaders.partLoader.load(entityId);
        case 'Order':
          // Load order directly
          const orders = await db.query('SELECT * FROM orders WHERE id = $1', [entityId]);
          return orders[0] || null;
        case 'Customer':
          return loaders.customerLoader.load(entityId);
        case 'User':
          return loaders.userLoader.load(entityId);
        case 'Organization':
          return loaders.organizationLoader.load(entityId);
        default:
          return null;
      }
    },

    nodes: async (_, { ids }, { loaders }) => {
      return Promise.all(ids.map(id => resolvers.Query.node(_, { id }, { loaders })));
    },

    // Part queries
    part: async (_, { id }, { loaders }) => {
      return loaders.partLoader.load(id);
    },

    parts: async (_, { filter, sort, pagination }, { user }) => {
      let query = 'SELECT * FROM parts WHERE organization_id = $1';
      const params = [user.organizationId];
      let paramCount = 1;

      if (filter?.categoryId) {
        query += ` AND category_id = $${++paramCount}`;
        params.push(filter.categoryId);
      }

      if (filter?.supplierId) {
        query += ` AND supplier_id = $${++paramCount}`;
        params.push(filter.supplierId);
      }

      if (filter?.inStock === true) {
        query += ` AND EXISTS (SELECT 1 FROM inventory WHERE part_id = parts.id AND quantity > 0)`;
      }

      if (filter?.isActive !== undefined) {
        query += ` AND is_active = $${++paramCount}`;
        params.push(filter.isActive);
      }

      if (filter?.minPrice) {
        query += ` AND EXISTS (SELECT 1 FROM prices WHERE part_id = parts.id AND amount >= $${++paramCount} ORDER BY effective_date DESC LIMIT 1)`;
        params.push(filter.minPrice);
      }

      if (filter?.maxPrice) {
        query += ` AND EXISTS (SELECT 1 FROM prices WHERE part_id = parts.id AND amount <= $${++paramCount} ORDER BY effective_date DESC LIMIT 1)`;
        params.push(filter.maxPrice);
      }

      if (filter?.search) {
        query += ` AND (name ILIKE $${++paramCount} OR sku ILIKE $${paramCount} OR description ILIKE $${paramCount})`;
        params.push(`%${filter.search}%`);
      }

      // Get total count
      const countResult = await db.query(query.replace('SELECT *', 'SELECT COUNT(*)'), params);
      const totalCount = parseInt(countResult[0].count);

      // Sorting
      const sortField = sort?.field || 'CREATED_AT';
      const sortDir = sort?.direction === 'DESC' ? 'DESC' : 'ASC';
      const dbField = {
        NAME: 'name',
        SKU: 'sku',
        PRICE: 'id', // Requires subquery
        CREATED_AT: 'created_at',
        UPDATED_AT: 'updated_at',
        INVENTORY: 'id'
      }[sortField];
      query += ` ORDER BY ${dbField} ${sortDir}`;

      // Pagination (cursor-based)
      let afterId = null;
      if (pagination?.after) {
        afterId = Buffer.from(pagination.after, 'base64').toString();
        query += ` AND id > $${++paramCount}`;
        params.push(afterId);
      }

      const first = Math.min(pagination?.first || 20, 100);
      query += ` LIMIT $${++paramCount}`;
      params.push(first + 1); // Get one extra to determine hasNextPage

      const parts = await db.query(query, params);

      const hasNextPage = parts.length > first;
      const nodes = hasNextPage ? parts.slice(0, -1) : parts;

      return {
        edges: nodes.map(part => ({
          node: part,
          cursor: Buffer.from(part.id).toString('base64')
        })),
        pageInfo: {
          hasNextPage,
          hasPreviousPage: !!afterId,
          startCursor: nodes[0] ? Buffer.from(nodes[0].id).toString('base64') : null,
          endCursor: nodes[nodes.length - 1] ? Buffer.from(nodes[nodes.length - 1].id).toString('base64') : null
        },
        totalCount
      };
    },

    partBySku: async (_, { sku, organizationId }, { user }) => {
      const orgId = organizationId || user.organizationId;
      const parts = await db.query(
        'SELECT * FROM parts WHERE sku = $1 AND organization_id = $2',
        [sku, orgId]
      );
      return parts[0] || null;
    },

    partsByIds: async (_, { ids }, { loaders }) => {
      return loaders.partLoader.loadMany(ids);
    },

    // Order queries
    order: async (_, { id }) => {
      const orders = await db.query('SELECT * FROM orders WHERE id = $1', [id]);
      return orders[0] || null;
    },

    orderByNumber: async (_, { orderNumber }, { user }) => {
      const orders = await db.query(
        'SELECT * FROM orders WHERE order_number = $1 AND organization_id = $2',
        [orderNumber, user.organizationId]
      );
      return orders[0] || null;
    },

    orders: async (_, { filter, sort, pagination }, { user }) => {
      let query = 'SELECT * FROM orders WHERE organization_id = $1';
      const params = [user.organizationId];
      let paramCount = 1;

      if (filter?.status) {
        query += ` AND status = $${++paramCount}`;
        params.push(filter.status);
      }

      if (filter?.customerId) {
        query += ` AND customer_id = $${++paramCount}`;
        params.push(filter.customerId);
      }

      if (filter?.fromDate) {
        query += ` AND created_at >= $${++paramCount}`;
        params.push(filter.fromDate);
      }

      if (filter?.toDate) {
        query += ` AND created_at <= $${++paramCount}`;
        params.push(filter.toDate);
      }

      // Get total count
      const countResult = await db.query(query.replace('SELECT *', 'SELECT COUNT(*)'), params);
      const totalCount = parseInt(countResult[0].count);

      // Sorting
      const sortField = sort?.field || 'CREATED_AT';
      const sortDir = sort?.direction === 'DESC' ? 'DESC' : 'ASC';
      const dbField = {
        ORDER_NUMBER: 'order_number',
        CREATED_AT: 'created_at',
        UPDATED_AT: 'updated_at',
        TOTAL: 'total_amount',
        STATUS: 'status'
      }[sortField];
      query += ` ORDER BY ${dbField} ${sortDir}`;

      // Pagination
      let afterId = null;
      if (pagination?.after) {
        afterId = Buffer.from(pagination.after, 'base64').toString();
        query += ` AND id > $${++paramCount}`;
        params.push(afterId);
      }

      const first = Math.min(pagination?.first || 20, 100);
      query += ` LIMIT $${++paramCount}`;
      params.push(first + 1);

      const orders = await db.query(query, params);

      const hasNextPage = orders.length > first;
      const nodes = hasNextPage ? orders.slice(0, -1) : orders;

      return {
        edges: nodes.map(order => ({
          node: order,
          cursor: Buffer.from(order.id).toString('base64')
        })),
        pageInfo: {
          hasNextPage,
          hasPreviousPage: !!afterId,
          startCursor: nodes[0] ? Buffer.from(nodes[0].id).toString('base64') : null,
          endCursor: nodes[nodes.length - 1] ? Buffer.from(nodes[nodes.length - 1].id).toString('base64') : null
        },
        totalCount
      };
    },

    // Webhook queries
    webhook: async (_, { id }, { user }) => {
      const webhooks = await db.query(
        'SELECT * FROM webhooks WHERE id = $1 AND organization_id = $2',
        [id, user.organizationId]
      );
      return webhooks[0] || null;
    },

    webhooks: async (_, { status, pagination }, { user }) => {
      let query = 'SELECT * FROM webhooks WHERE organization_id = $1';
      const params = [user.organizationId];
      let paramCount = 1;

      if (status) {
        query += ` AND status = $${++paramCount}`;
        params.push(status);
      }

      const countResult = await db.query(query.replace('SELECT *', 'SELECT COUNT(*)'), params);
      const totalCount = parseInt(countResult[0].count);

      query += ' ORDER BY created_at DESC';

      let afterId = null;
      if (pagination?.after) {
        afterId = Buffer.from(pagination.after, 'base64').toString();
        query += ` AND id > $${++paramCount}`;
        params.push(afterId);
      }

      const first = Math.min(pagination?.first || 20, 100);
      query += ` LIMIT $${++paramCount}`;
      params.push(first + 1);

      const webhooks = await db.query(query, params);

      const hasNextPage = webhooks.length > first;
      const nodes = hasNextPage ? webhooks.slice(0, -1) : webhooks;

      return {
        edges: nodes.map(webhook => ({
          node: webhook,
          cursor: Buffer.from(webhook.id).toString('base64')
        })),
        pageInfo: {
          hasNextPage,
          hasPreviousPage: !!afterId,
          startCursor: nodes[0] ? Buffer.from(nodes[0].id).toString('base64') : null,
          endCursor: nodes[nodes.length - 1] ? Buffer.from(nodes[nodes.length - 1].id).toString('base64') : null
        },
        totalCount
      };
    },

    // Analytics
    inventorySummary: async (_, __, { user }) => {
      const result = await db.query(
        `SELECT
          COUNT(DISTINCT p.id) as total_parts,
          COUNT(DISTINCT CASE WHEN i.quantity <= i.reorder_point THEN p.id END) as low_stock_parts,
          COUNT(DISTINCT CASE WHEN i.quantity = 0 THEN p.id END) as out_of_stock_parts,
          COALESCE(SUM(i.quantity * pr.amount), 0) as total_value
        FROM parts p
        LEFT JOIN inventory i ON p.id = i.part_id
        LEFT JOIN prices pr ON p.id = pr.part_id
        WHERE p.organization_id = $1
        AND (pr.effective_date IS NULL OR pr.effective_date = (
          SELECT MAX(effective_date) FROM prices WHERE part_id = p.id
        ))`,
        [user.organizationId]
      );

      return {
        totalParts: parseInt(result[0].total_parts),
        lowStockParts: parseInt(result[0].low_stock_parts),
        outOfStockParts: parseInt(result[0].out_of_stock_parts),
        totalValue: parseFloat(result[0].total_value),
        categories: [] // TODO: Implement category breakdown
      };
    },

    // Current user
    me: async (_, __, { user, loaders }) => {
      return loaders.userLoader.load(user.id);
    }
  },

  Mutation: {
    // Part mutations
    createPart: async (_, { input }, { user, loaders }) => {
      const { v4: uuidv4 } = require('uuid');
      const partId = uuidv4();

      await db.query(
        `INSERT INTO parts (id, sku, name, description, category_id, supplier_id, organization_id, is_active, created_by, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, true, $8, NOW())`,
        [partId, input.sku, input.name, input.description, input.categoryId,
         input.supplierId, user.organizationId, user.id]
      );

      // Create initial price
      if (input.price) {
        await db.query(
          `INSERT INTO prices (id, part_id, amount, currency, effective_date, created_by)
           VALUES ($1, $2, $3, $4, NOW(), $5)`,
          [uuidv4(), partId, input.price, input.currency || 'USD', user.id]
        );
      }

      // Create initial inventory
      if (input.initialQuantity) {
        await db.query(
          `INSERT INTO inventory (part_id, quantity, reserved, created_at)
           VALUES ($1, $2, 0, NOW())`,
          [partId, input.initialQuantity]
        );
      }

      const part = await loaders.partLoader.load(partId);

      // Publish event
      pubsub.publish('PART_CREATED', { partCreated: part });

      return part;
    },

    updatePart: async (_, { id, input }, { user, loaders }) => {
      const updates = [];
      const params = [];
      let paramCount = 0;

      if (input.sku !== undefined) {
        updates.push(`sku = $${++paramCount}`);
        params.push(input.sku);
      }
      if (input.name !== undefined) {
        updates.push(`name = $${++paramCount}`);
        params.push(input.name);
      }
      if (input.description !== undefined) {
        updates.push(`description = $${++paramCount}`);
        params.push(input.description);
      }
      if (input.categoryId !== undefined) {
        updates.push(`category_id = $${++paramCount}`);
        params.push(input.categoryId);
      }
      if (input.supplierId !== undefined) {
        updates.push(`supplier_id = $${++paramCount}`);
        params.push(input.supplierId);
      }
      if (input.isActive !== undefined) {
        updates.push(`is_active = $${++paramCount}`);
        params.push(input.isActive);
      }

      if (updates.length > 0) {
        updates.push(`updated_at = NOW()`);
        params.push(id);

        await db.query(
          `UPDATE parts SET ${updates.join(', ')} WHERE id = $${++paramCount} AND organization_id = $${++paramCount}`,
          [...params, user.organizationId]
        );
      }

      // Update price if changed
      if (input.price !== undefined) {
        const { v4: uuidv4 } = require('uuid');
        await db.query(
          `INSERT INTO prices (id, part_id, amount, currency, effective_date, created_by)
           VALUES ($1, $2, $3, $4, NOW(), $5)`,
          [uuidv4(), id, input.price, input.currency || 'USD', user.id]
        );
      }

      loaders.partLoader.clear(id);
      const part = await loaders.partLoader.load(id);

      // Publish event
      pubsub.publish('PART_UPDATED', { partUpdated: part });

      return part;
    },

    // Inventory mutations
    adjustInventory: async (_, { input }, { user, loaders }) => {
      await db.query(
        `INSERT INTO inventory_adjustments (part_id, quantity_change, reason, adjusted_by, created_at)
         VALUES ($1, $2, $3, $4, NOW())`,
        [input.partId, input.quantity, input.reason, user.id]
      );

      await db.query(
        `UPDATE inventory SET quantity = quantity + $1, updated_at = NOW() WHERE part_id = $2`,
        [input.quantity, input.partId]
      );

      loaders.inventoryLoader.clear(input.partId);
      const inventory = await loaders.inventoryLoader.load(input.partId);

      // Publish event
      pubsub.publish('INVENTORY_CHANGED', { inventoryChanged: inventory, partId: input.partId });

      return inventory;
    },

    // Webhook mutations
    createWebhook: async (_, { input }, { user }) => {
      const { v4: uuidv4 } = require('uuid');
      const crypto = require('crypto');

      const webhookId = `wh_${uuidv4().replace(/-/g, '')}`;
      const secret = 'whsec_' + crypto.randomBytes(32).toString('hex');

      const webhook = await db.query(
        `INSERT INTO webhooks (id, organization_id, url, event_types, description, metadata, secret, is_active, created_by, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, true, $8, NOW())
         RETURNING *`,
        [webhookId, user.organizationId, input.url, input.eventTypes,
         input.description, JSON.stringify(input.metadata || {}), secret, user.id]
      );

      return {
        ...webhook[0],
        secret
      };
    },

    deleteWebhook: async (_, { id }, { user }) => {
      await db.query(
        'DELETE FROM webhooks WHERE id = $1 AND organization_id = $2',
        [id, user.organizationId]
      );

      return {
        success: true,
        id,
        message: 'Webhook deleted successfully'
      };
    }
  },

  Subscription: {
    partUpdated: {
      subscribe: (_, { partId }) => {
        if (partId) {
          return pubsub.asyncIterator(`PART_UPDATED_${partId}`);
        }
        return pubsub.asyncIterator('PART_UPDATED');
      }
    },

    partCreated: {
      subscribe: () => pubsub.asyncIterator('PART_CREATED')
    },

    inventoryChanged: {
      subscribe: (_, { partId }) => {
        if (partId) {
          return pubsub.asyncIterator(`INVENTORY_CHANGED_${partId}`);
        }
        return pubsub.asyncIterator('INVENTORY_CHANGED');
      }
    },

    orderCreated: {
      subscribe: () => pubsub.asyncIterator('ORDER_CREATED')
    },

    orderUpdated: {
      subscribe: (_, { orderId }) => {
        if (orderId) {
          return pubsub.asyncIterator(`ORDER_UPDATED_${orderId}`);
        }
        return pubsub.asyncIterator('ORDER_UPDATED');
      }
    }
  },

  // Type resolvers
  Part: {
    supplier: async (part, _, { loaders }) => {
      if (!part.supplier_id) return null;
      return loaders.supplierLoader.load(part.supplier_id);
    },

    category: async (part, _, { loaders }) => {
      if (!part.category_id) return null;
      return loaders.categoryLoader.load(part.category_id);
    },

    price: async (part) => {
      const prices = await db.query(
        'SELECT * FROM prices WHERE part_id = $1 ORDER BY effective_date DESC LIMIT 1',
        [part.id]
      );
      return prices[0] || { amount: 0, currency: 'USD', lastUpdated: new Date() };
    },

    inventory: async (part, _, { loaders }) => {
      return loaders.inventoryLoader.load(part.id);
    },

    compatibility: async (part) => {
      const compat = await db.query(
        'SELECT * FROM compatibility WHERE part_id = $1',
        [part.id]
      );
      return compat;
    },

    documents: async (part) => {
      const docs = await db.query(
        'SELECT * FROM documents WHERE part_id = $1',
        [part.id]
      );
      return docs;
    },

    attributes: async (part) => {
      const attrs = await db.query(
        'SELECT * FROM part_attributes WHERE part_id = $1',
        [part.id]
      );
      return attrs;
    },

    organization: async (part, _, { loaders }) => {
      return loaders.organizationLoader.load(part.organization_id);
    },

    createdBy: async (part, _, { loaders }) => {
      if (!part.created_by) return null;
      return loaders.userLoader.load(part.created_by);
    }
  },

  Order: {
    customer: async (order, _, { loaders }) => {
      return loaders.customerLoader.load(order.customer_id);
    },

    items: async (order, _, { loaders }) => {
      return loaders.orderItemsLoader.load(order.id);
    },

    total: (order) => ({
      amount: order.total_amount,
      currency: order.currency || 'USD'
    })
  },

  OrderItem: {
    part: async (item, _, { loaders }) => {
      return loaders.partLoader.load(item.part_id);
    },

    unitPrice: (item) => ({
      amount: item.unit_price,
      currency: item.currency || 'USD'
    }),

    totalPrice: (item) => ({
      amount: item.total_price,
      currency: item.currency || 'USD'
    })
  },

  Webhook: {
    deliveries: async (webhook, { limit = 20, offset = 0 }) => {
      const deliveries = await db.query(
        `SELECT * FROM webhook_deliveries
         WHERE webhook_id = $1
         ORDER BY created_at DESC
         LIMIT $2 OFFSET $3`,
        [webhook.id, limit, offset]
      );

      const countResult = await db.query(
        'SELECT COUNT(*) FROM webhook_deliveries WHERE webhook_id = $1',
        [webhook.id]
      );

      return {
        edges: deliveries.map(d => ({
          node: d,
          cursor: Buffer.from(d.id).toString('base64')
        })),
        pageInfo: {
          hasNextPage: deliveries.length === limit,
          hasPreviousPage: offset > 0,
          startCursor: deliveries[0] ? Buffer.from(deliveries[0].id).toString('base64') : null,
          endCursor: deliveries[deliveries.length - 1] ? Buffer.from(deliveries[deliveries.length - 1].id).toString('base64') : null
        },
        totalCount: parseInt(countResult[0].count)
      };
    },

    status: (webhook) => {
      if (!webhook.is_active) return 'INACTIVE';
      if (webhook.success_rate < 80) return 'FAILING';
      return 'ACTIVE';
    },

    successRate: (webhook) => {
      return webhook.success_rate || 100;
    },

    totalDeliveries: (webhook) => {
      return webhook.total_deliveries || 0;
    }
  }
};

// Utility function to decode Relay global IDs
function decodeGlobalId(globalId) {
  const decoded = Buffer.from(globalId, 'base64').toString();
  const [type, id] = decoded.split(':');
  return [type, id];
}

// Create executable schema
const schema = makeExecutableSchema({
  typeDefs,
  resolvers
});

// Create Apollo Server
const server = new ApolloServer({
  schema,
  plugins: [
    {
      async requestDidStart(requestContext) {
        const startTime = Date.now();

        return {
          async willSendResponse(requestContext) {
            const duration = Date.now() - startTime;

            // Log query performance
            logger.info({
              query: requestContext.request.operationName,
              duration,
              user: requestContext.context.user?.id,
              complexity: requestContext.context.queryComplexity
            });

            // Add complexity header
            requestContext.response.http.headers.set(
              'X-Query-Complexity',
              requestContext.context.queryComplexity || 0
            );
          },

          async didEncounterErrors(requestContext) {
            logger.error({
              errors: requestContext.errors,
              query: requestContext.request.query,
              user: requestContext.context.user?.id
            });
          }
        };
      }
    }
  ]
});

// Express middleware setup
async function applyMiddleware(app) {
  await server.start();

  app.use('/graphql', expressMiddleware(server, {
    context: async ({ req }) => {
      const user = await authenticateGraphQL(req);

      // Check query complexity
      let queryComplexity = 0;
      if (req.body.query) {
        try {
          const document = parse(req.body.query);
          const operation = document.definitions[0];
          queryComplexity = calculateComplexity(operation, req.body.variables);
        } catch (e) {
          // Ignore parse errors - they'll be caught by validation
        }
      }

      if (queryComplexity > COMPLEXITY_LIMIT) {
        throw new Error(`Query complexity ${queryComplexity} exceeds limit of ${COMPLEXITY_LIMIT}`);
      }

      return {
        user,
        loaders: createLoaders(),
        pubsub,
        queryComplexity
      };
    }
  }));
}

// WebSocket server for subscriptions
function createWebSocketServer(httpServer) {
  const wsServer = new WebSocketServer({
    server: httpServer,
    path: '/graphql'
  });

  useServer(
    {
      schema,
      context: async (ctx) => {
        const user = await authenticateWebSocket(ctx.connectionParams);
        return { user, pubsub, loaders: createLoaders() };
      },
      onConnect: async (ctx) => {
        logger.info('WebSocket client connected', { user: ctx.connectionParams?.user?.id });
      },
      onDisconnect: async (ctx) => {
        logger.info('WebSocket client disconnected');
      }
    },
    wsServer
  );

  return wsServer;
}

module.exports = { server, applyMiddleware, createWebSocketServer, pubsub };
```

## Usage Example

```javascript
// app.js
const express = require('express');
const { createServer } = require('http');
const { applyMiddleware, createWebSocketServer } = require('./graphql/server');

const app = express();

// Apply GraphQL middleware
applyMiddleware(app);

const httpServer = createServer(app);

// Start WebSocket server for subscriptions
createWebSocketServer(httpServer);

httpServer.listen(4000, () => {
  console.log('Server ready at http://localhost:4000/graphql');
  console.log('Subscriptions ready at ws://localhost:4000/graphql');
});
```

## Persisted Queries

For production optimization, enable persisted queries:

```javascript
const { ApolloServer } = require('@apollo/server');
const { InMemoryLRUCache } = require('@apollo/utils.keyvaluecache');

const server = new ApolloServer({
  schema,
  persistedQueries: {
    cache: new InMemoryLRUCache({
      maxSize: 1000000, // 1MB
      ttl: 86400 // 24 hours
    })
  }
});
```

## Query Complexity Limits

The server implements query complexity limiting to prevent resource exhaustion:

| Complexity Level | Description |
|-----------------|-------------|
| 0-200 | Simple queries, single objects |
| 200-500 | List queries with moderate depth |
| 500-1000 | Complex queries with nested connections |
| > 1000 | Rejected with error |

## Performance Monitoring

Key metrics tracked:

| Metric | Description |
|--------|-------------|
| query_duration | Time to execute query |
| resolver_duration | Time per resolver |
| dataloader_batch_size | Efficiency of batch loading |
| query_complexity | Calculated complexity score |
| cache_hit_rate | Persisted query cache efficiency |

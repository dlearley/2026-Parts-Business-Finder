# SDK Development

## Overview

Multi-language SDKs provide idiomatic, type-safe access to the Parts Finder API. SDKs are auto-generated from the GraphQL schema and augmented with hand-crafted utilities for common use cases.

## JavaScript/TypeScript SDK

### Package Structure

```
packages/sdk-js/
├── src/
│   ├── client.ts           # Main client class
│   ├── realtime.ts         # WebSocket client
│   ├── hooks/              # React hooks
│   │   ├── useParts.ts
│   │   ├── useOrders.ts
│   │   ├── useRealtime.ts
│   │   └── index.ts
│   ├── generated/          # Auto-generated from GraphQL
│   │   ├── sdk.ts          # GraphQL operations
│   │   └── types.ts        # TypeScript types
│   ├── errors.ts           # Error classes
│   ├── pagination.ts       # Pagination helpers
│   └── index.ts
├── tests/
│   ├── unit/
│   └── integration/
├── package.json
├── tsconfig.json
└── README.md
```

### Client Implementation

```typescript
// packages/sdk-js/src/client.ts
import { GraphQLClient } from 'graphql-request';
import { getSdk, Sdk } from './generated/sdk';
import { PartsFinderError, AuthenticationError, RateLimitError } from './errors';
import { RealtimeClient } from './realtime';

export interface PartsFinderConfig {
  /** Your API key */
  apiKey: string;
  /** GraphQL endpoint URL */
  endpoint?: string;
  /** Request timeout in milliseconds */
  timeout?: number;
  /** Enable debug logging */
  debug?: boolean;
  /** Retry configuration */
  retry?: {
    /** Maximum retry attempts */
    maxRetries?: number;
    /** Initial retry delay in milliseconds */
    delay?: number;
  };
}

export class PartsFinderClient {
  private sdk: Sdk;
  private config: Required<PartsFinderConfig>;
  private realtimeClient: RealtimeClient | null = null;

  constructor(config: PartsFinderConfig) {
    this.config = {
      endpoint: 'https://api.parts-finder.com/graphql',
      timeout: 30000,
      debug: false,
      retry: { maxRetries: 3, delay: 1000 },
      ...config
    };

    const client = new GraphQLClient(this.config.endpoint, {
      headers: {
        authorization: `Bearer ${this.config.apiKey}`
      },
      timeout: this.config.timeout
    });

    // Add error handling middleware
    client.requestConfig.requestMiddleware = async (request) => {
      if (this.config.debug) {
        console.log('GraphQL Request:', request);
      }
      return request;
    };

    client.requestConfig.responseMiddleware = (response) => {
      if (this.config.debug) {
        console.log('GraphQL Response:', response);
      }

      // Handle errors
      if (response.errors && response.errors.length > 0) {
        const error = response.errors[0];
        const code = error.extensions?.code;

        switch (code) {
          case 'UNAUTHENTICATED':
            throw new AuthenticationError(error.message);
          case 'RATE_LIMITED':
            throw new RateLimitError(
              error.message,
              error.extensions?.retryAfter
            );
          default:
            throw new PartsFinderError(error.message, code);
        }
      }
    };

    this.sdk = getSdk(client);
  }

  // Parts API
  parts = {
    get: async (id: string) => {
      const result = await this.sdk.GetPart({ id });
      return result.part;
    },

    getBySku: async (sku: string, organizationId?: string) => {
      const result = await this.sdk.GetPartBySku({ sku, organizationId });
      return result.partBySku;
    },

    list: async (options?: {
      filter?: any;
      sort?: any;
      first?: number;
      after?: string;
    }) => {
      const result = await this.sdk.ListParts({
        filter: options?.filter,
        sort: options?.sort,
        first: options?.first || 20,
        after: options?.after
      });
      return this.processConnection(result.parts);
    },

    search: async (query: string, filters?: any) => {
      const result = await this.sdk.SearchParts({
        query,
        filters,
        first: 20
      });
      return result.searchParts;
    },

    create: async (input: any) => {
      const result = await this.sdk.CreatePart({ input });
      return result.createPart;
    },

    update: async (id: string, input: any) => {
      const result = await this.sdk.UpdatePart({ id, input });
      return result.updatePart;
    },

    delete: async (id: string) => {
      const result = await this.sdk.DeletePart({ id });
      return result.deletePart;
    }
  };

  // Orders API
  orders = {
    get: async (id: string) => {
      const result = await this.sdk.GetOrder({ id });
      return result.order;
    },

    getByNumber: async (orderNumber: string) => {
      const result = await this.sdk.GetOrderByNumber({ orderNumber });
      return result.orderByNumber;
    },

    list: async (options?: {
      filter?: any;
      sort?: any;
      first?: number;
      after?: string;
    }) => {
      const result = await this.sdk.ListOrders({
        filter: options?.filter,
        sort: options?.sort,
        first: options?.first || 20,
        after: options?.after
      });
      return this.processConnection(result.orders);
    },

    create: async (input: any) => {
      const result = await this.sdk.CreateOrder({ input });
      return result.createOrder;
    },

    updateStatus: async (id: string, status: string, reason?: string) => {
      const result = await this.sdk.UpdateOrderStatus({ id, status, reason });
      return result.updateOrderStatus;
    },

    cancel: async (id: string, reason: string) => {
      const result = await this.sdk.CancelOrder({ id, reason });
      return result.cancelOrder;
    }
  };

  // Inventory API
  inventory = {
    adjust: async (partId: string, quantity: number, reason: string) => {
      const result = await this.sdk.AdjustInventory({
        input: { partId, quantity, reason }
      });
      return result.adjustInventory;
    },

    bulkAdjust: async (inputs: Array<{ partId: string; quantity: number; reason: string }>) => {
      const result = await this.sdk.BulkAdjustInventory({ inputs });
      return result.bulkAdjustInventory;
    }
  };

  // Webhooks API
  webhooks = {
    create: async (input: any) => {
      const result = await this.sdk.CreateWebhook({ input });
      return result.createWebhook;
    },

    list: async (options?: { status?: string; first?: number; after?: string }) => {
      const result = await this.sdk.ListWebhooks({
        status: options?.status as any,
        first: options?.first || 20,
        after: options?.after
      });
      return this.processConnection(result.webhooks);
    },

    get: async (id: string) => {
      const result = await this.sdk.GetWebhook({ id });
      return result.webhook;
    },

    update: async (id: string, input: any) => {
      const result = await this.sdk.UpdateWebhook({ id, input });
      return result.updateWebhook;
    },

    delete: async (id: string) => {
      const result = await this.sdk.DeleteWebhook({ id });
      return result.deleteWebhook;
    },

    test: async (id: string, eventType?: string) => {
      const result = await this.sdk.TestWebhook({ id, eventType });
      return result.testWebhook;
    },

    regenerateSecret: async (id: string) => {
      const result = await this.sdk.RegenerateWebhookSecret({ id });
      return result.regenerateWebhookSecret;
    }
  };

  // Analytics API
  analytics = {
    inventorySummary: async () => {
      const result = await this.sdk.GetInventorySummary();
      return result.inventorySummary;
    },

    salesReport: async (period: { start: string; end: string }) => {
      const result = await this.sdk.GetSalesReport({ period });
      return result.salesReport;
    },

    lowStockParts: async (limit?: number) => {
      const result = await this.sdk.GetLowStockParts({ limit: limit || 20 });
      return result.lowStockParts;
    }
  };

  // Real-time
  realtime() {
    if (!this.realtimeClient) {
      this.realtimeClient = new RealtimeClient({
        apiKey: this.config.apiKey,
        endpoint: this.config.endpoint.replace('/graphql', '/realtime')
      });
    }
    return this.realtimeClient;
  }

  // Pagination helper
  private processConnection<T>(connection: any) {
    return {
      data: connection.edges.map((e: any) => e.node),
      pageInfo: connection.pageInfo,
      totalCount: connection.totalCount,
      // Helper for fetching next page
      hasNextPage: () => connection.pageInfo.hasNextPage,
      hasPreviousPage: () => connection.pageInfo.hasPreviousPage,
      // Cursor for pagination
      endCursor: connection.pageInfo.endCursor,
      startCursor: connection.pageInfo.startCursor
    };
  }
}

export default PartsFinderClient;
```

### Error Classes

```typescript
// packages/sdk-js/src/errors.ts

export class PartsFinderError extends Error {
  constructor(
    message: string,
    public code?: string,
    public statusCode?: number
  ) {
    super(message);
    this.name = 'PartsFinderError';
  }
}

export class AuthenticationError extends PartsFinderError {
  constructor(message: string = 'Authentication failed') {
    super(message, 'UNAUTHENTICATED', 401);
    this.name = 'AuthenticationError';
  }
}

export class RateLimitError extends PartsFinderError {
  constructor(
    message: string = 'Rate limit exceeded',
    public retryAfter?: number
  ) {
    super(message, 'RATE_LIMITED', 429);
    this.name = 'RateLimitError';
  }
}

export class ValidationError extends PartsFinderError {
  constructor(
    message: string,
    public validationErrors?: Array<{ field: string; message: string }>
  ) {
    super(message, 'VALIDATION_ERROR', 422);
    this.name = 'ValidationError';
  }
}

export class NotFoundError extends PartsFinderError {
  constructor(resource: string) {
    super(`${resource} not found`, 'NOT_FOUND', 404);
    this.name = 'NotFoundError';
  }
}
```

## Python SDK

### Package Structure

```
packages/sdk-python/
├── partsfinder/
│   ├── __init__.py
│   ├── client.py
│   ├── realtime.py
│   ├── models.py
│   ├── exceptions.py
│   └── pagination.py
├── tests/
├── pyproject.toml
└── README.md
```

### Client Implementation

```python
# packages/sdk-python/partsfinder/client.py
from typing import Optional, Dict, Any, List
import requests
from dataclasses import dataclass
from .exceptions import PartsFinderError, AuthenticationError, RateLimitError
from .pagination import PaginatedResult
from .models import Part, Order, Webhook


@dataclass
class Config:
    api_key: str
    endpoint: str = "https://api.parts-finder.com/graphql"
    timeout: int = 30
    max_retries: int = 3


class PartsFinderClient:
    """Parts Finder API Client"""

    def __init__(self, api_key: str, **kwargs):
        self.config = Config(api_key=api_key, **kwargs)
        self.session = requests.Session()
        self.session.headers.update({
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json"
        })

    def _execute(self, query: str, variables: Optional[Dict] = None) -> Dict:
        """Execute a GraphQL query"""
        response = self.session.post(
            self.config.endpoint,
            json={"query": query, "variables": variables or {}},
            timeout=self.config.timeout
        )

        # Handle HTTP errors
        if response.status_code == 401:
            raise AuthenticationError()
        if response.status_code == 429:
            retry_after = int(response.headers.get("Retry-After", 60))
            raise RateLimitError(retry_after=retry_after)
        response.raise_for_status()

        data = response.json()

        # Handle GraphQL errors
        if "errors" in data:
            error = data["errors"][0]
            code = error.get("extensions", {}).get("code")
            raise PartsFinderError(error["message"], code)

        return data["data"]

    # Parts API
    def get_part(self, part_id: str) -> Part:
        """Get a part by ID"""
        query = """
        query GetPart($id: ID!) {
            part(id: $id) {
                id
                sku
                name
                description
                price { amount currency }
                inventory { quantity available }
            }
        }
        """
        result = self._execute(query, {"id": part_id})
        return Part.from_dict(result["part"])

    def get_part_by_sku(self, sku: str) -> Optional[Part]:
        """Get a part by SKU"""
        query = """
        query GetPartBySku($sku: String!) {
            partBySku(sku: $sku) {
                id
                sku
                name
                price { amount currency }
            }
        }
        """
        result = self._execute(query, {"sku": sku})
        return Part.from_dict(result["partBySku"]) if result["partBySku"] else None

    def list_parts(
        self,
        filter: Optional[Dict] = None,
        sort: Optional[Dict] = None,
        first: int = 20,
        after: Optional[str] = None
    ) -> PaginatedResult[Part]:
        """List parts with pagination"""
        query = """
        query ListParts($filter: PartFilter, $sort: PartSort, $first: Int, $after: String) {
            parts(filter: $filter, sort: $sort, pagination: {first: $first, after: $after}) {
                edges { node { id sku name price { amount } } cursor }
                pageInfo { hasNextPage hasPreviousPage startCursor endCursor }
                totalCount
            }
        }
        """
        result = self._execute(query, {
            "filter": filter,
            "sort": sort,
            "first": first,
            "after": after
        })
        return PaginatedResult.from_connection(result["parts"], Part)

    def search_parts(self, query_str: str, filters: Optional[Dict] = None) -> Dict:
        """Search parts"""
        query = """
        query SearchParts($query: String!, $filters: SearchFilters) {
            searchParts(query: $query, filters: $filters) {
                parts { edges { node { id sku name } } }
                totalCount
            }
        }
        """
        result = self._execute(query, {"query": query_str, "filters": filters})
        return result["searchParts"]

    def create_part(self, input_data: Dict) -> Part:
        """Create a new part"""
        query = """
        mutation CreatePart($input: CreatePartInput!) {
            createPart(input: $input) {
                id
                sku
                name
            }
        }
        """
        result = self._execute(query, {"input": input_data})
        return Part.from_dict(result["createPart"])

    def update_part(self, part_id: str, input_data: Dict) -> Part:
        """Update a part"""
        query = """
        mutation UpdatePart($id: ID!, $input: UpdatePartInput!) {
            updatePart(id: $id, input: $input) {
                id
                sku
                name
            }
        }
        """
        result = self._execute(query, {"id": part_id, "input": input_data})
        return Part.from_dict(result["updatePart"])

    def delete_part(self, part_id: str) -> bool:
        """Delete a part"""
        query = """
        mutation DeletePart($id: ID!) {
            deletePart(id: $id) { success id }
        }
        """
        result = self._execute(query, {"id": part_id})
        return result["deletePart"]["success"]

    # Orders API
    def get_order(self, order_id: str) -> Order:
        """Get an order by ID"""
        query = """
        query GetOrder($id: ID!) {
            order(id: $id) {
                id
                orderNumber
                status
                total { amount currency }
            }
        }
        """
        result = self._execute(query, {"id": order_id})
        return Order.from_dict(result["order"])

    def list_orders(
        self,
        filter: Optional[Dict] = None,
        first: int = 20,
        after: Optional[str] = None
    ) -> PaginatedResult[Order]:
        """List orders"""
        query = """
        query ListOrders($filter: OrderFilter, $first: Int, $after: String) {
            orders(filter: $filter, pagination: {first: $first, after: $after}) {
                edges { node { id orderNumber status total { amount } } cursor }
                pageInfo { hasNextPage endCursor }
                totalCount
            }
        }
        """
        result = self._execute(query, {
            "filter": filter,
            "first": first,
            "after": after
        })
        return PaginatedResult.from_connection(result["orders"], Order)

    def create_order(self, input_data: Dict) -> Order:
        """Create a new order"""
        query = """
        mutation CreateOrder($input: CreateOrderInput!) {
            createOrder(input: $input) {
                id
                orderNumber
                status
                total { amount }
            }
        }
        """
        result = self._execute(query, {"input": input_data})
        return Order.from_dict(result["createOrder"])

    # Webhooks API
    def create_webhook(self, url: str, event_types: List[str], **kwargs) -> Webhook:
        """Create a webhook"""
        query = """
        mutation CreateWebhook($input: CreateWebhookInput!) {
            createWebhook(input: $input) {
                id
                url
                eventTypes
                secret
                status
            }
        }
        """
        result = self._execute(query, {
            "input": {
                "url": url,
                "eventTypes": event_types,
                **kwargs
            }
        })
        return Webhook.from_dict(result["createWebhook"])

    def list_webhooks(self) -> List[Webhook]:
        """List all webhooks"""
        query = """
        query ListWebhooks {
            webhooks {
                edges { node { id url eventTypes status } }
            }
        }
        """
        result = self._execute(query)
        return [Webhook.from_dict(e["node"]) for e in result["webhooks"]["edges"]]

    # Inventory API
    def adjust_inventory(self, part_id: str, quantity: int, reason: str) -> Dict:
        """Adjust inventory for a part"""
        query = """
        mutation AdjustInventory($input: AdjustInventoryInput!) {
            adjustInventory(input: $input) {
                part { id sku }
                quantity
                available
            }
        }
        """
        result = self._execute(query, {
            "input": {"partId": part_id, "quantity": quantity, "reason": reason}
        })
        return result["adjustInventory"]

    # Analytics API
    def get_inventory_summary(self) -> Dict:
        """Get inventory summary"""
        query = """
        query GetInventorySummary {
            inventorySummary {
                totalParts
                lowStockParts
                outOfStockParts
            }
        }
        """
        result = self._execute(query)
        return result["inventorySummary"]

    def get_sales_report(self, start: str, end: str) -> Dict:
        """Get sales report for a period"""
        query = """
        query GetSalesReport($period: DateRange!) {
            salesReport(period: $period) {
                totalRevenue { amount }
                totalOrders
                averageOrderValue { amount }
            }
        }
        """
        result = self._execute(query, {"period": {"start": start, "end": end}})
        return result["salesReport"]
```

### Models

```python
# packages/sdk-python/partsfinder/models.py
from dataclasses import dataclass
from typing import Optional, List, Dict, Any


@dataclass
class Part:
    id: str
    sku: str
    name: str
    description: Optional[str] = None
    price: Optional[Dict[str, Any]] = None
    inventory: Optional[Dict[str, Any]] = None

    @classmethod
    def from_dict(cls, data: Dict) -> "Part":
        return cls(
            id=data["id"],
            sku=data["sku"],
            name=data["name"],
            description=data.get("description"),
            price=data.get("price"),
            inventory=data.get("inventory")
        )


@dataclass
class Order:
    id: str
    order_number: str
    status: str
    total: Optional[Dict[str, Any]] = None

    @classmethod
    def from_dict(cls, data: Dict) -> "Order":
        return cls(
            id=data["id"],
            order_number=data["orderNumber"],
            status=data["status"],
            total=data.get("total")
        )


@dataclass
class Webhook:
    id: str
    url: str
    event_types: List[str]
    status: str
    secret: Optional[str] = None

    @classmethod
    def from_dict(cls, data: Dict) -> "Webhook":
        return cls(
            id=data["id"],
            url=data["url"],
            event_types=data["eventTypes"],
            status=data["status"],
            secret=data.get("secret")
        )
```

### Pagination Helper

```python
# packages/sdk-python/partsfinder/pagination.py
from typing import TypeVar, Generic, List, Type, Callable
from dataclasses import dataclass

T = TypeVar("T")


@dataclass
class PageInfo:
    has_next_page: bool
    has_previous_page: bool
    start_cursor: Optional[str]
    end_cursor: Optional[str]


class PaginatedResult(Generic[T]):
    def __init__(
        self,
        data: List[T],
        page_info: PageInfo,
        total_count: int
    ):
        self.data = data
        self.page_info = page_info
        self.total_count = total_count

    @classmethod
    def from_connection(
        cls,
        connection: dict,
        model_class: Type[T],
        from_dict: Optional[Callable] = None
    ) -> "PaginatedResult[T]":
        from_dict = from_dict or model_class.from_dict

        edges = connection.get("edges", [])
        data = [from_dict(e["node"]) for e in edges]

        page_info_data = connection.get("pageInfo", {})
        page_info = PageInfo(
            has_next_page=page_info_data.get("hasNextPage", False),
            has_previous_page=page_info_data.get("hasPreviousPage", False),
            start_cursor=page_info_data.get("startCursor"),
            end_cursor=page_info_data.get("endCursor")
        )

        return cls(
            data=data,
            page_info=page_info,
            total_count=connection.get("totalCount", len(data))
        )

    def has_next_page(self) -> bool:
        return self.page_info.has_next_page

    def has_previous_page(self) -> bool:
        return self.page_info.has_previous_page
```

## SDK Generation

### GraphQL Code Generator Config

```yaml
# codegen.yml
schema: https://api.parts-finder.com/graphql
generates:
  packages/sdk-js/src/generated/sdk.ts:
    plugins:
      - typescript
      - typescript-operations
      - typescript-graphql-request
    config:
      rawRequest: false
      skipTypename: true
      enumsAsTypes: true

  packages/sdk-python/partsfinder/generated/operations.py:
    plugins:
      - python-operations
    config:
      packageName: partsfinder
```

## Publishing

### NPM (JavaScript)

```json
{
  "name": "@partsfinder/sdk",
  "version": "1.0.0",
  "description": "Parts Finder API SDK",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "files": ["dist"],
  "scripts": {
    "build": "tsc",
    "test": "jest",
    "lint": "eslint src/",
    "generate": "graphql-codegen --config codegen.yml",
    "prepublishOnly": "npm run build"
  },
  "publishConfig": {
    "access": "public",
    "registry": "https://registry.npmjs.org"
  }
}
```

### PyPI (Python)

```toml
[project]
name = "partsfinder"
version = "1.0.0"
description = "Parts Finder API SDK"
readme = "README.md"
license = {text = "MIT"}
requires-python = ">=3.8"
dependencies = [
    "requests>=2.28.0",
    "websockets>=11.0",
]

[project.urls]
Homepage = "https://github.com/partsfinder/python-sdk"
Documentation = "https://developers.parts-finder.com"
```

## Testing

### Integration Tests

```typescript
// tests/integration/parts.test.ts
import { PartsFinderClient } from '../../src/client';

describe('Parts API', () => {
  const client = new PartsFinderClient({
    apiKey: process.env.TEST_API_KEY!,
    endpoint: process.env.TEST_ENDPOINT
  });

  it('should list parts', async () => {
    const result = await client.parts.list({ first: 5 });
    expect(result.data).toBeInstanceOf(Array);
    expect(result.totalCount).toBeGreaterThanOrEqual(0);
  });

  it('should get a part by ID', async () => {
    const parts = await client.parts.list({ first: 1 });
    if (parts.data.length > 0) {
      const part = await client.parts.get(parts.data[0].id);
      expect(part.id).toBe(parts.data[0].id);
    }
  });

  it('should create and delete a part', async () => {
    const newPart = await client.parts.create({
      sku: `TEST-${Date.now()}`,
      name: 'Test Part',
      price: 9.99
    });

    expect(newPart.sku).toContain('TEST-');

    const deleted = await client.parts.delete(newPart.id);
    expect(deleted.success).toBe(true);
  });
});
```

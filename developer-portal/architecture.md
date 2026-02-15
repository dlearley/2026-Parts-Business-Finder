# Developer Portal Architecture

## Overview

The Developer Portal provides a comprehensive platform for developers to discover, explore, and integrate with the Parts Finder API. Built with Next.js for optimal performance and SEO.

## Components

### Frontend Architecture

```
developer-portal/
├── app/                          # Next.js 13+ app directory
│   ├── (docs)/                   # Documentation routes
│   │   ├── getting-started/
│   │   ├── api-reference/
│   │   ├── graphql/
│   │   ├── webhooks/
│   │   └── sdks/
│   ├── api/                      # API routes
│   │   ├── keys/
│   │   ├── explorer/
│   │   └── webhooks/test/
│   ├── dashboard/                # Developer dashboard
│   │   ├── page.tsx
│   │   ├── keys/
│   │   ├── webhooks/
│   │   └── usage/
│   ├── components/
│   │   ├── ApiExplorer.tsx
│   │   ├── GraphiQL.tsx
│   │   ├── CodeExamples.tsx
│   │   ├── WebhookTester.tsx
│   │   └── Navigation/
│   └── layout.tsx
├── components/ui/                # shadcn/ui components
├── lib/
│   ├── graphql.ts
│   ├── auth.ts
│   └── api.ts
├── content/                      # MDX documentation
│   ├── getting-started.mdx
│   ├── authentication.mdx
│   └── ...
└── public/
    ├── images/
    └── logos/
```

### Technology Stack

| Component | Technology |
|-----------|------------|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS |
| UI Components | shadcn/ui |
| Documentation | MDX + Contentlayer |
| GraphQL IDE | GraphiQL |
| REST Explorer | Swagger UI |
| Authentication | NextAuth.js |
| State | Zustand |

### Next.js Configuration

```javascript
// next.config.js
/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    mdxRs: true,
  },
  images: {
    domains: ['parts-finder.com', 'avatars.githubusercontent.com'],
  },
  async rewrites() {
    return [
      {
        source: '/api/graphql',
        destination: process.env.GRAPHQL_ENDPOINT || 'http://localhost:4000/graphql',
      },
    ];
  },
};

const withMDX = require('@next/mdx')({
  extension: /\.mdx?$/,
  options: {
    remarkPlugins: [],
    rehypePlugins: [],
  },
});

module.exports = withMDX(nextConfig);
```

## API Key Management

### API Key Service

```javascript
// lib/apiKeyService.js
const crypto = require('crypto');

class APIKeyService {
  async generateKey(organizationId, userId, options = {}) {
    const keyId = crypto.randomBytes(16).toString('hex');
    const keySecret = crypto.randomBytes(32).toString('hex');

    const apiKey = await db.query(
      `INSERT INTO api_keys (
        id, organization_id, created_by,
        name, permissions, rate_limit,
        expires_at, last_used_at, created_at,
        is_active, use_count
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, NULL, NOW(), true, 0)
      RETURNING *`,
      [
        keyId,
        organizationId,
        userId,
        options.name || 'Default API Key',
        options.permissions || ['read:parts', 'read:orders'],
        options.rateLimit || 1000,
        options.expiresAt || null
      ]
    );

    return {
      id: apiKey[0].id,
      key: `pf_${keyId}_${keySecret}`,
      name: apiKey[0].name,
      permissions: apiKey[0].permissions,
      rateLimit: apiKey[0].rate_limit,
      expiresAt: apiKey[0].expires_at,
      createdAt: apiKey[0].created_at
    };
  }

  async validateKey(key) {
    const [prefix, keyId, secret] = key.split('_');

    if (prefix !== 'pf' || !keyId || !secret) {
      return null;
    }

    const apiKey = await db.query(
      `SELECT * FROM api_keys
       WHERE id = $1 AND is_active = true
       AND (expires_at IS NULL OR expires_at > NOW())`,
      [keyId]
    );

    if (!apiKey || apiKey.length === 0) {
      return null;
    }

    // Update last used
    await db.query(
      `UPDATE api_keys
       SET last_used_at = NOW(), use_count = use_count + 1
       WHERE id = $1`,
      [keyId]
    );

    return {
      id: apiKey[0].id,
      organizationId: apiKey[0].organization_id,
      permissions: apiKey[0].permissions,
      rateLimit: apiKey[0].rate_limit
    };
  }

  async listKeys(organizationId) {
    const keys = await db.query(
      `SELECT id, name, permissions, rate_limit, expires_at,
              last_used_at, use_count, created_at, is_active
       FROM api_keys
       WHERE organization_id = $1
       ORDER BY created_at DESC`,
      [organizationId]
    );

    return keys.map(k => ({
      id: k.id,
      name: k.name,
      permissions: k.permissions,
      rateLimit: k.rate_limit,
      expiresAt: k.expires_at,
      lastUsedAt: k.last_used_at,
      useCount: k.use_count,
      createdAt: k.created_at,
      isActive: k.is_active
    }));
  }

  async revokeKey(keyId, organizationId) {
    await db.query(
      `UPDATE api_keys
       SET is_active = false, revoked_at = NOW()
       WHERE id = $1 AND organization_id = $2`,
      [keyId, organizationId]
    );

    return { success: true };
  }

  async getUsageStats(keyId, organizationId, period = '30d') {
    const stats = await db.query(
      `SELECT
        DATE_TRUNC('day', created_at) as date,
        COUNT(*) as request_count,
        AVG(response_time) as avg_response_time
       FROM api_request_logs
       WHERE api_key_id = $1
       AND created_at > NOW() - INTERVAL '${period}'
       GROUP BY DATE_TRUNC('day', created_at)
       ORDER BY date`,
      [keyId]
    );

    return stats;
  }
}

module.exports = new APIKeyService();
```

### API Key Management UI

```typescript
// app/dashboard/keys/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Copy, Eye, EyeOff, Key, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

interface APIKey {
  id: string;
  name: string;
  permissions: string[];
  rateLimit: number;
  expiresAt: string | null;
  lastUsedAt: string | null;
  useCount: number;
  createdAt: string;
  isActive: boolean;
}

export default function APIKeysPage() {
  const [keys, setKeys] = useState<APIKey[]>([]);
  const [showNewKey, setShowNewKey] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    fetchKeys();
  }, []);

  const fetchKeys = async () => {
    const response = await fetch('/api/keys');
    const data = await response.json();
    setKeys(data.keys);
  };

  const createKey = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsCreating(true);

    const formData = new FormData(e.currentTarget);
    const response = await fetch('/api/keys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: formData.get('name'),
        permissions: [formData.get('permissions')],
        rateLimit: parseInt(formData.get('rateLimit') as string),
      }),
    });

    const data = await response.json();
    setNewKey(data.key);
    setShowNewKey(true);
    setIsCreating(false);
    fetchKeys();
  };

  const revokeKey = async (keyId: string) => {
    if (!confirm('Are you sure you want to revoke this API key?')) return;

    await fetch(`/api/keys/${keyId}`, { method: 'DELETE' });
    toast.success('API key revoked');
    fetchKeys();
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">API Keys</h1>
        <Dialog>
          <DialogTrigger asChild>
            <Button>Create New Key</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Create API Key</DialogTitle>
            </DialogHeader>
            {showNewKey && newKey ? (
              <div className="space-y-4">
                <div className="rounded-lg bg-green-50 p-4 border border-green-200">
                  <p className="text-sm text-green-800 mb-2">
                    Your API key has been created. Copy it now - you won't be able to see it again!
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 bg-black text-white p-2 rounded text-sm break-all">
                      {newKey}
                    </code>
                    <Button size="icon" variant="outline" onClick={() => copyToClipboard(newKey)}>
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <Button onClick={() => { setShowNewKey(false); setNewKey(null); }}>
                  Done
                </Button>
              </div>
            ) : (
              <form onSubmit={createKey} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Key Name</Label>
                  <Input id="name" name="name" placeholder="Production API Key" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="permissions">Permissions</Label>
                  <Select name="permissions" defaultValue="read:parts">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="read:parts">Read Parts Only</SelectItem>
                      <SelectItem value="read:all">Read All</SelectItem>
                      <SelectItem value="write:parts">Read/Write Parts</SelectItem>
                      <SelectItem value="admin">Full Access</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="rateLimit">Rate Limit (requests/hour)</Label>
                  <Input id="rateLimit" name="rateLimit" type="number" defaultValue="1000" />
                </div>
                <Button type="submit" disabled={isCreating}>
                  {isCreating ? 'Creating...' : 'Create Key'}
                </Button>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4">
        {keys.map((key) => (
          <Card key={key.id}>
            <CardHeader className="flex flex-row items-center justify-between">
              <div className="flex items-center gap-3">
                <Key className="h-5 w-5 text-muted-foreground" />
                <div>
                  <CardTitle className="text-lg">{key.name}</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Created {new Date(key.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={key.isActive ? 'default' : 'secondary'}>
                  {key.isActive ? 'Active' : 'Revoked'}
                </Badge>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => revokeKey(key.id)}
                  disabled={!key.isActive}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground">Permissions</p>
                  <p>{key.permissions.join(', ')}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Rate Limit</p>
                  <p>{key.rateLimit}/hour</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Usage</p>
                  <p>{key.useCount.toLocaleString()} requests</p>
                </div>
                {key.lastUsedAt && (
                  <div>
                    <p className="text-muted-foreground">Last Used</p>
                    <p>{new Date(key.lastUsedAt).toLocaleDateString()}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
```

## Interactive API Explorer

### GraphQL Explorer Component

```typescript
// components/GraphiQL.tsx
'use client';

import { useEffect, useRef } from 'react';
import { createGraphiQLFetcher } from '@graphiql/toolkit';
import { GraphiQL } from 'graphiql';
import 'graphiql/graphiql.css';

interface GraphQLExplorerProps {
  apiKey: string;
  endpoint?: string;
}

export default function GraphQLExplorer({ apiKey, endpoint = '/api/graphql' }: GraphQLExplorerProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const fetcher = createGraphiQLFetcher({
      url: endpoint,
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });

    // GraphiQL is mounted here
  }, [apiKey, endpoint]);

  return (
    <div ref={containerRef} className="h-[600px] border rounded-lg overflow-hidden">
      <GraphiQL
        fetcher={createGraphiQLFetcher({
          url: endpoint,
          headers: { Authorization: `Bearer ${apiKey}` },
        })}
        defaultQuery={`# Welcome to Parts Finder GraphQL API
# Try running this query:

query GetParts {
  parts(first: 5) {
    edges {
      node {
        id
        sku
        name
        price {
          amount
          currency
        }
        inventory {
          available
        }
      }
    }
  }
}`}
      />
    </div>
  );
}
```

## Webhook Testing Tools

### Webhook Tester Component

```typescript
// components/WebhookTester.tsx
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, XCircle, Clock, Send } from 'lucide-react';
import { toast } from 'sonner';

const EVENT_TYPES = [
  'part.created',
  'part.updated',
  'part.deleted',
  'order.created',
  'order.status_changed',
  'inventory.low_stock',
];

interface TestResult {
  success: boolean;
  responseStatus?: number;
  responseTime?: number;
  responseBody?: string;
  error?: string;
  timestamp: string;
}

export default function WebhookTester() {
  const [url, setUrl] = useState('');
  const [eventType, setEventType] = useState('part.created');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);

  const testWebhook = async () => {
    if (!url) {
      toast.error('Please enter a webhook URL');
      return;
    }

    setIsLoading(true);
    setResult(null);

    try {
      const response = await fetch('/api/webhooks/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, eventType }),
      });

      const data = await response.json();
      setResult(data);
    } catch (error) {
      toast.error('Failed to test webhook');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Send className="h-5 w-5" />
          Webhook Tester
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="webhook-url">Webhook URL</Label>
          <Input
            id="webhook-url"
            placeholder="https://your-app.com/webhook"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label>Event Type</Label>
          <Select value={eventType} onValueChange={setEventType}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EVENT_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {type}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Button onClick={testWebhook} disabled={isLoading} className="w-full">
          {isLoading ? 'Sending...' : 'Send Test Event'}
        </Button>

        {result && (
          <div className="rounded-lg border p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {result.success ? (
                  <CheckCircle className="h-5 w-5 text-green-500" />
                ) : (
                  <XCircle className="h-5 w-5 text-red-500" />
                )}
                <span className="font-medium">
                  {result.success ? 'Success' : 'Failed'}
                </span>
              </div>
              {result.responseStatus && (
                <Badge variant={result.success ? 'default' : 'destructive'}>
                  HTTP {result.responseStatus}
                </Badge>
              )}
            </div>

            {result.responseTime && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Clock className="h-4 w-4" />
                <span>{result.responseTime}ms</span>
              </div>
            )}

            {result.responseBody && (
              <div className="space-y-1">
                <p className="text-sm font-medium">Response Body</p>
                <pre className="bg-muted p-2 rounded text-xs overflow-auto max-h-40">
                  {result.responseBody}
                </pre>
              </div>
            )}

            {result.error && (
              <div className="text-sm text-red-600 bg-red-50 p-2 rounded">
                {result.error}
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              {new Date(result.timestamp).toLocaleString()}
            </p>
          </div>
        )}

        <div className="rounded-lg bg-muted p-4">
          <p className="text-sm font-medium mb-2">Sample Payload</p>
          <pre className="text-xs overflow-auto">
            {JSON.stringify({
              eventId: `test-${Date.now()}`,
              eventType,
              timestamp: Date.now(),
              data: getSamplePayload(eventType),
            }, null, 2)}
          </pre>
        </div>
      </CardContent>
    </Card>
  );
}

function getSamplePayload(eventType: string) {
  const payloads: Record<string, object> = {
    'part.created': {
      partId: 'part_123',
      sku: 'WIDGET-001',
      name: 'Premium Widget',
      categoryId: 'cat_456',
    },
    'part.updated': {
      partId: 'part_123',
      sku: 'WIDGET-001',
      changes: [{ field: 'price', oldValue: '9.99', newValue: '12.99' }],
    },
    'order.created': {
      orderId: 'ord_789',
      orderNumber: 'ORD-2024-001',
      customerId: 'cust_456',
      totalAmount: 129.99,
    },
    'inventory.low_stock': {
      partId: 'part_123',
      sku: 'WIDGET-001',
      currentStock: 5,
      reorderPoint: 10,
    },
  };

  return payloads[eventType] || { message: 'Test event' };
}
```

## Deployment

### Docker Configuration

```dockerfile
# Dockerfile
FROM node:20-alpine AS base

# Install dependencies
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# Build
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# Production
FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
CMD ["node", "server.js"]
```

### Kubernetes Deployment

```yaml
# k8s/developer-portal.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: developer-portal
  namespace: platform
spec:
  replicas: 3
  selector:
    matchLabels:
      app: developer-portal
  template:
    metadata:
      labels:
        app: developer-portal
    spec:
      containers:
      - name: portal
        image: parts-finder/developer-portal:latest
        ports:
        - containerPort: 3000
        env:
        - name: GRAPHQL_ENDPOINT
          value: http://api-service:4000/graphql
        - name: NEXTAUTH_URL
          value: https://developers.parts-finder.com
        - name: NEXTAUTH_SECRET
          valueFrom:
            secretKeyRef:
              name: developer-portal-secrets
              key: nextauth-secret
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
  name: developer-portal
  namespace: platform
spec:
  selector:
    app: developer-portal
  ports:
  - port: 80
    targetPort: 3000
  type: ClusterIP
---
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: developer-portal
  namespace: platform
  annotations:
    cert-manager.io/cluster-issuer: letsencrypt-prod
    nginx.ingress.kubernetes.io/ssl-redirect: "true"
spec:
  tls:
  - hosts:
    - developers.parts-finder.com
    secretName: developer-portal-tls
  rules:
  - host: developers.parts-finder.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: developer-portal
            port:
              number: 80
```

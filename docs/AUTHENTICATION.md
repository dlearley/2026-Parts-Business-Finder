# Authentication Guide

The 2026 Parts Business Finder API supports two types of authentication:

## 1. API Keys (X-API-Key)
Used for server-to-server integrations. Include the key in the `X-API-Key` header.

```bash
curl -H "X-API-Key: pf_live_your_key_here" https://api.partsfinder.com/v1/search?q=engine
```

## 2. Bearer Tokens (JWT)
Used for client-side or user-authorized access. Include the token in the `Authorization` header.

```bash
curl -H "Authorization: Bearer your_jwt_token_here" https://api.partsfinder.com/v1/search?q=engine
```

## API Scopes

| Scope | Description |
|-------|-------------|
| `search:read` | Can search for businesses |
| `business:read` | Can read detailed business info |
| `business:write` | Can create/update businesses |
| `business:delete` | Can delete businesses |
| `analytics:read` | Can read usage analytics |
| `webhooks:admin` | Can manage webhooks |

## Getting an API Key
1. Sign in to the Developer Portal
2. Navigate to "API Keys"
3. Click "Create New Key"
4. Select required scopes
5. Copy your key (it will only be shown once)

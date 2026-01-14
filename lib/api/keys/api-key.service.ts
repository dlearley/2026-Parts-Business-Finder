export enum APIKeyTier {
  FREE = 'free',
  PRO = 'pro',
  ENTERPRISE = 'enterprise',
  PARTNER = 'partner'
}

export enum APIScope {
  SEARCH_READ = 'search:read',
  BUSINESS_READ = 'business:read',
  BUSINESS_WRITE = 'business:write',
  BUSINESS_DELETE = 'business:delete',
  ANALYTICS_READ = 'analytics:read',
  WEBHOOKS = 'webhooks:admin'
}

export interface APIKey {
  id: string;
  key: string; // Hashed
  name: string;
  description?: string;
  owner: string; // User/organization ID
  tier: APIKeyTier;
  
  // Rate limiting
  rateLimit: {
    requests: number;      // Max requests
    window: number;        // Per N seconds
    burstSize?: number;    // Allow burst
  };
  
  // Capabilities
  scopes: APIScope[];      // What this key can access
  allowedIPs?: string[];   // IP whitelist
  
  // Management
  lastUsed?: Date;
  createdAt: Date;
  expiresAt?: Date;
  rotatedAt?: Date;
  
  // Status
  active: boolean;
  suspended: boolean;
  suspensionReason?: string;
}

export class APIKeyService {
  async createKey(params: {
    owner: string;
    name: string;
    tier: APIKeyTier;
    scopes: APIScope[];
  }): Promise<APIKey & { rawKey: string }> {
    // Implementation for key generation and storage
    throw new Error('Not implemented');
  }

  async validateKey(key: string): Promise<APIKey> {
    // Implementation for key validation
    throw new Error('Not implemented');
  }

  async rotateKey(id: string): Promise<{ rawKey: string }> {
    // Implementation for key rotation
    throw new Error('Not implemented');
  }

  async revokeKey(id: string): Promise<void> {
    // Implementation for key revocation
    throw new Error('Not implemented');
  }
}

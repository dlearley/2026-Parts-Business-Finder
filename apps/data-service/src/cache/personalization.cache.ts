export class PersonalizationCache {
  private cache: Map<string, { data: any; expiresAt: number }>;

  constructor() {
    this.cache = new Map();
    this.startCleanupInterval();
  }

  async get(key: string): Promise<any | null> {
    const entry = this.cache.get(key);

    if (!entry) {
      return null;
    }

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }

    return entry.data;
  }

  async set(key: string, data: any, ttlSeconds: number): Promise<void> {
    const expiresAt = Date.now() + ttlSeconds * 1000;

    this.cache.set(key, {
      data,
      expiresAt,
    });
  }

  async delete(key: string): Promise<void> {
    this.cache.delete(key);
  }

  async clear(): Promise<void> {
    this.cache.clear();
  }

  async invalidateUser(userId: string): Promise<void> {
    const keysToDelete: string[] = [];

    for (const key of this.cache.keys()) {
      if (key.includes(userId)) {
        keysToDelete.push(key);
      }
    }

    for (const key of keysToDelete) {
      this.cache.delete(key);
    }
  }

  async invalidatePattern(pattern: string): Promise<void> {
    const keysToDelete: string[] = [];

    for (const key of this.cache.keys()) {
      if (key.includes(pattern)) {
        keysToDelete.push(key);
      }
    }

    for (const key of keysToDelete) {
      this.cache.delete(key);
    }
  }

  getStats(): { size: number; keys: string[] } {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys()),
    };
  }

  private startCleanupInterval(): void {
    setInterval(() => {
      const now = Date.now();
      const keysToDelete: string[] = [];

      for (const [key, entry] of this.cache.entries()) {
        if (now > entry.expiresAt) {
          keysToDelete.push(key);
        }
      }

      for (const key of keysToDelete) {
        this.cache.delete(key);
      }
    }, 60000);
  }
}

export class RedisPersonalizationCache {
  private redisClient: any;

  constructor(redisClient?: any) {
    this.redisClient = redisClient;
  }

  async get(key: string): Promise<any | null> {
    if (!this.redisClient) {
      return null;
    }

    try {
      const data = await this.redisClient.get(`pers:${key}`);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Redis get error:', error);
      return null;
    }
  }

  async set(key: string, data: any, ttlSeconds: number): Promise<void> {
    if (!this.redisClient) {
      return;
    }

    try {
      await this.redisClient.setex(
        `pers:${key}`,
        ttlSeconds,
        JSON.stringify(data)
      );
    } catch (error) {
      console.error('Redis set error:', error);
    }
  }

  async delete(key: string): Promise<void> {
    if (!this.redisClient) {
      return;
    }

    try {
      await this.redisClient.del(`pers:${key}`);
    } catch (error) {
      console.error('Redis delete error:', error);
    }
  }

  async clear(): Promise<void> {
    if (!this.redisClient) {
      return;
    }

    try {
      const keys = await this.redisClient.keys('pers:*');
      if (keys.length > 0) {
        await this.redisClient.del(...keys);
      }
    } catch (error) {
      console.error('Redis clear error:', error);
    }
  }

  async invalidateUser(userId: string): Promise<void> {
    if (!this.redisClient) {
      return;
    }

    try {
      const keys = await this.redisClient.keys(`pers:*:${userId}:*`);
      if (keys.length > 0) {
        await this.redisClient.del(...keys);
      }
    } catch (error) {
      console.error('Redis invalidateUser error:', error);
    }
  }

  async invalidatePattern(pattern: string): Promise<void> {
    if (!this.redisClient) {
      return;
    }

    try {
      const keys = await this.redisClient.keys(`pers:*${pattern}*`);
      if (keys.length > 0) {
        await this.redisClient.del(...keys);
      }
    } catch (error) {
      console.error('Redis invalidatePattern error:', error);
    }
  }

  async getStats(): Promise<{ keyCount: number }> {
    if (!this.redisClient) {
      return { keyCount: 0 };
    }

    try {
      const keys = await this.redisClient.keys('pers:*');
      return { keyCount: keys.length };
    } catch (error) {
      console.error('Redis getStats error:', error);
      return { keyCount: 0 };
    }
  }
}

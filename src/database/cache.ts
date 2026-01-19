import Redis from'redis';

const redisClient = Redis.createClient({
 url: process.env.REDIS_URL ||'redis://localhost:6379',
 socket: {
   connectTimeout: 5000,
   reconnectStrategy: (retries) => Math.min(retries * 50, 500),
 },
});

redisClient.on('connect', () => {
 console.log('✅ Connected to Redis');
});

redisClient.on('error', (err) => {
 console.error('❌ Redis connection error:', err);
});

export const connectRedis = async () => {
 try {
   await redisClient.connect();
 } catch (error) {
   console.error('Failed to connect to Redis:', error);
   // Continue without Redis if connection fails
 }
};

export const getCache = async (key: string) => {
 try {
   const data = await redisClient.get(key);
   return data ? JSON.parse(data) : null;
 } catch (error) {
   console.error('Redis get error:', error);
   return null;
 }
};

export const setCache = async (key: string, data: any, expireSeconds = 3600) => {
 try {
   await redisClient.setEx(key, expireSeconds, JSON.stringify(data));
 } catch (error) {
   console.error('Redis set error:', error);
 }
};

export const deleteCache = async (key: string) => {
 try {
   await redisClient.del(key);
 } catch (error) {
   console.error('Redis delete error:', error);
 }
};

export const invalidateDealCache = async (dealId: string) => {
 await deleteCache(`deal:${dealId}`);
 await deleteCache('pipeline:kanban');
 await deleteCache('pipeline:summary');
 await deleteCache('pipeline:forecast');
};

export const invalidatePipelineCache = async () => {
 const keys = await redisClient.keys('pipeline:*');
 if (keys.length > 0) {
   await redisClient.del(keys);
 }
};

export default redisClient;
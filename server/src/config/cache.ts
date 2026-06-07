import { redis } from '@/config/redis';
import { logger } from '@/config/logger';

export const CACHE_TTL = {
  USER_PROFILE: 300,
  SECT_DETAILS: 300,
  SECT_LIST: 60,
  DISCIPLE_DETAILS: 120,
  SKILL_LIST: 300,
  BUILDING_DETAILS: 120,
  TASK_DETAILS: 60,
  TASK_LIST: 30,
  LEADERBOARD: 300,
  PRICE_SUGGESTION: 3600,
  TRADE_LIST: 60,
  WAR_DETAILS: 60,
  COMBAT_STATS: 3600,
  ONLINE_USERS: 60,
} as const;

export const CACHE_KEYS = {
  USER_PROFILE: (userId: string) => `user:profile:${userId}`,
  SECT_DETAILS: (sectId: string) => `sect:details:${sectId}`,
  SECT_LIST: (page: number, pageSize: number, filters: string) => `sect:list:${page}:${pageSize}:${filters}`,
  DISCIPLE_DETAILS: (discipleId: string) => `disciple:details:${discipleId}`,
  DISCIPLE_LIST: (sectId: string, page: number, pageSize: number) => `disciple:list:${sectId}:${page}:${pageSize}`,
  SKILL_LIST: (sectId: string, type: string) => `skill:list:${sectId}:${type}`,
  BUILDING_DETAILS: (buildingId: string) => `building:details:${buildingId}`,
  BUILDING_LIST: (sectId: string) => `building:list:${sectId}`,
  TASK_DETAILS: (taskId: string) => `task:details:${taskId}`,
  TASK_LIST: (filters: string) => `task:list:${filters}`,
  LEADERBOARD: (type: string) => `leaderboard:${type}`,
  PRICE_SUGGESTION: (itemType: string, itemName: string) => `price:suggestion:${itemType}:${itemName}`,
  TRADE_LIST: (filters: string) => `trade:list:${filters}`,
  WAR_DETAILS: (warId: string) => `war:details:${warId}`,
  COMBAT_STATS: (discipleId: string) => `combat:stats:${discipleId}`,
  SECT_MEMBERS: (sectId: string) => `sect:members:${sectId}`,
} as const;

export class CacheManager {
  private static instance: CacheManager;

  private constructor() {}

  static getInstance(): CacheManager {
    if (!CacheManager.instance) {
      CacheManager.instance = new CacheManager();
    }
    return CacheManager.instance;
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const value = await redis.get(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      logger.error(`Cache get error for key ${key}:`, error);
      return null;
    }
  }

  async set(key: string, value: any, ttl?: number): Promise<void> {
    try {
      const serialized = JSON.stringify(value);
      if (ttl) {
        await redis.set(key, serialized, ttl);
      } else {
        await redis.set(key, serialized);
      }
    } catch (error) {
      logger.error(`Cache set error for key ${key}:`, error);
    }
  }

  async del(key: string): Promise<void> {
    try {
      await redis.del(key);
    } catch (error) {
      logger.error(`Cache delete error for key ${key}:`, error);
    }
  }

  async delPattern(pattern: string): Promise<void> {
    try {
      const client = redis.getClient();
      const keys = await client.keys(pattern);
      if (keys.length > 0) {
        await client.del(...keys);
      }
    } catch (error) {
      logger.error(`Cache delete pattern error for pattern ${pattern}:`, error);
    }
  }

  async invalidateUser(userId: string): Promise<void> {
    await this.del(CACHE_KEYS.USER_PROFILE(userId));
  }

  async invalidateSect(sectId: string): Promise<void> {
    await Promise.all([
      this.del(CACHE_KEYS.SECT_DETAILS(sectId)),
      this.delPattern(`sect:list:*`),
      this.delPattern(`disciple:list:${sectId}:*`),
      this.del(CACHE_KEYS.BUILDING_LIST(sectId)),
      this.delPattern(`skill:list:${sectId}:*`),
    ]);
  }

  async invalidateDisciple(discipleId: string): Promise<void> {
    await Promise.all([
      this.del(CACHE_KEYS.DISCIPLE_DETAILS(discipleId)),
      this.del(CACHE_KEYS.COMBAT_STATS(discipleId)),
    ]);
  }

  async invalidateTask(taskId: string): Promise<void> {
    await Promise.all([
      this.del(CACHE_KEYS.TASK_DETAILS(taskId)),
      this.delPattern('task:list:*'),
    ]);
  }

  async invalidateTrade(): Promise<void> {
    await this.delPattern('trade:list:*');
  }

  async invalidateLeaderboard(type?: string): Promise<void> {
    if (type) {
      await this.del(CACHE_KEYS.LEADERBOARD(type));
    } else {
      await this.delPattern('leaderboard:*');
    }
  }

  async getOrSet<T>(
    key: string,
    fetcher: () => Promise<T>,
    ttl: number
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    const value = await fetcher();
    await this.set(key, value, ttl);
    return value;
  }
}

export const cacheManager = CacheManager.getInstance();

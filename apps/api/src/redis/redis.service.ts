import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis | null = null;

  getClient(): Redis | null {
    if (this.client) {
      return this.client;
    }
    const url = process.env.REDIS_URL;
    if (!url) {
      return null;
    }
    try {
      this.client = new Redis(url, { maxRetriesPerRequest: 2, lazyConnect: true });
      this.client.on('error', (error) => {
        this.logger.warn(`Redis error: ${error.message}`);
      });
      void this.client.connect().catch((error: Error) => {
        this.logger.warn(`Redis unavailable: ${error.message}`);
        this.client = null;
      });
      return this.client;
    } catch (error) {
      this.logger.warn(`Redis init failed: ${(error as Error).message}`);
      return null;
    }
  }

  async onModuleDestroy() {
    if (this.client) {
      await this.client.quit();
    }
  }
}

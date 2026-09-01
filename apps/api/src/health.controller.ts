import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from './common/decorators/public.decorator';
import { ApiResponse } from './common/http/api-response';
import { PrismaService } from './prisma/prisma.service';
import { RedisService } from './redis/redis.service';

@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Public()
  @Get()
  check() {
    return ApiResponse.ok({ status: 'ok' });
  }

  @Public()
  @Get('ready')
  async ready() {
    let db: 'ok' | 'error' = 'ok';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      db = 'error';
    }

    let redis: 'ok' | 'disabled' | 'error' = 'disabled';
    const client = this.redis.getClient();
    if (client) {
      try {
        const pong = await client.ping();
        redis = pong ? 'ok' : 'error';
      } catch {
        redis = 'error';
      }
    }

    if (db !== 'ok') {
      throw new ServiceUnavailableException({
        message: 'Database is not ready',
        error_code: 'NOT_READY',
        data: { status: 'error', db, redis },
      });
    }

    return ApiResponse.ok({ status: 'ok', db, redis });
  }
}

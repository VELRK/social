import { Body, Controller, Get, Post, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { Public } from '../common/decorators/public.decorator';
import { ApiResponse } from '../common/http/api-response';
import { WhatsAppWebhooksService } from './whatsapp-webhooks.service';

@ApiTags('webhooks')
@Controller('webhooks/meta')
export class MetaWebhookController {
  constructor(private readonly webhooks: WhatsAppWebhooksService) {}

  @Public()
  @SkipThrottle()
  @Get()
  async verify(@Query() query: Record<string, string>, @Res() res: Response) {
    const challenge = await this.webhooks.verify({
      'hub.mode': query['hub.mode'],
      'hub.verify_token': query['hub.verify_token'],
      'hub.challenge': query['hub.challenge'],
    });
    return res.status(200).type('text/plain').send(challenge);
  }

  @Public()
  @SkipThrottle()
  @Post()
  async ingest(@Body() payload: Record<string, unknown>) {
    const result = await this.webhooks.ingest(payload);
    return ApiResponse.ok(result, result.duplicate ? 'Duplicate webhook ignored' : 'Webhook stored');
  }

  @Public()
  @SkipThrottle()
  @Get('oauth')
  async oauth(
    @Query('code') code?: string,
    @Query('state') state?: string,
    @Query('error') error?: string,
  ) {
    return ApiResponse.ok(
      {
        received: true,
        code: code ? 'present' : null,
        state: state ?? null,
        error: error ?? null,
      },
      'Meta OAuth redirect captured. Token exchange can be completed when the Meta app is connected.',
    );
  }
}

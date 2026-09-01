import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto, IngestWebhookDto, QueryPaymentsDto, RefundPaymentDto } from './dto/payment.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('payments')
@ApiBearerAuth()
@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get()
  @RequirePermission('payments.view')
  async list(@CurrentUser() user: AuthUser, @Query() query: QueryPaymentsDto) {
    const result = await this.payments.list(user, query);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }

  @Public()
  @SkipThrottle()
  @Post('webhooks')
  async webhook(@Body() dto: IngestWebhookDto & { payload?: object }) {
    const row = await this.payments.ingestWebhook(null, dto.provider, dto.eventId, dto.payload ?? dto);
    return ApiResponse.ok({ id: row.id, duplicate: false }, 'Webhook stored');
  }

  @Get(':id')
  @RequirePermission('payments.view')
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.payments.findOne(user, id));
  }

  @Post()
  @RequirePermission('payments.create')
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreatePaymentDto) {
    return ApiResponse.ok(await this.payments.create(user, dto), 'Payment recorded');
  }

  @Post(':id/refund')
  @RequirePermission('payments.refund')
  async refund(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: RefundPaymentDto) {
    return ApiResponse.ok(await this.payments.refund(user, id, dto), 'Refund recorded');
  }
}

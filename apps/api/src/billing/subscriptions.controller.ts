import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SubscriptionsService } from './subscriptions.service';
import {
  AssignSubscriptionDto,
  ChangePlanDto,
  PayInvoiceDto,
  QueryInvoicesDto,
  QuerySubscriptionsDto,
} from './dto/billing.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('subscriptions')
@ApiBearerAuth()
@Controller()
export class SubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get('subscriptions')
  @RequirePermission('subscriptions.view')
  async list(@CurrentUser() user: AuthUser, @Query() query: QuerySubscriptionsDto) {
    const result = await this.subscriptions.list(user, query);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }

  @Get('subscriptions/current')
  @RequirePermission('subscriptions.view')
  async current(@CurrentUser() user: AuthUser) {
    return ApiResponse.ok(await this.subscriptions.current(user));
  }

  @Get('subscriptions/:id')
  @RequirePermission('subscriptions.view')
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.subscriptions.findOne(user, id));
  }

  @Post('subscriptions')
  @RequirePermission('subscriptions.create')
  async assign(@CurrentUser() user: AuthUser, @Body() dto: AssignSubscriptionDto) {
    return ApiResponse.ok(await this.subscriptions.assign(user, dto), 'Subscription assigned');
  }

  @Patch('subscriptions/:id/change-plan')
  @RequirePermission('subscriptions.update')
  async changePlan(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: ChangePlanDto) {
    return ApiResponse.ok(await this.subscriptions.changePlan(user, id, dto), 'Plan changed');
  }

  @Patch('subscriptions/:id/cancel')
  @RequirePermission('subscriptions.cancel')
  async cancel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.subscriptions.cancel(user, id), 'Subscription cancelled');
  }

  @Get('invoices')
  @RequirePermission('billing.view')
  async invoices(@CurrentUser() user: AuthUser, @Query() query: QueryInvoicesDto) {
    const result = await this.subscriptions.listInvoices(user, query);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }

  @Post('invoices/:id/pay')
  @RequirePermission('billing.create')
  async pay(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: PayInvoiceDto) {
    return ApiResponse.ok(await this.subscriptions.payInvoice(user, id, dto), 'Invoice marked paid');
  }
}

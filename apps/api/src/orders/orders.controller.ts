import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { OrderStatus } from '@prisma/client';
import { OrdersService } from './orders.service';
import { CreateOrderDto, QueryOrdersDto, TransitionOrderDto, UpdateOrderDto } from './dto/order.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  @RequirePermission('orders.view')
  async list(@CurrentUser() user: AuthUser, @Query() query: QueryOrdersDto) {
    const result = await this.orders.list(user, query);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }

  @Get('export')
  @RequirePermission('orders.export')
  async export(@CurrentUser() user: AuthUser) {
    return ApiResponse.ok(await this.orders.exportAll(user), 'Export ready');
  }

  @Get(':id')
  @RequirePermission('orders.view')
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.orders.findOne(user, id));
  }

  @Post()
  @RequirePermission('orders.create')
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateOrderDto) {
    return ApiResponse.ok(await this.orders.create(user, dto), 'Order created successfully');
  }

  @Patch(':id')
  @RequirePermission('orders.update')
  async update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateOrderDto) {
    return ApiResponse.ok(await this.orders.update(user, id, dto), 'Order updated');
  }

  @Patch(':id/approve')
  @RequirePermission('orders.approve')
  async approve(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: TransitionOrderDto) {
    return ApiResponse.ok(await this.orders.approve(user, id, dto.note), 'Order approved');
  }

  @Patch(':id/return-request')
  @RequirePermission('orders.update')
  async returnRequest(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: TransitionOrderDto) {
    return ApiResponse.ok(
      await this.orders.transition(user, id, OrderStatus.RETURN_REQUESTED, dto.note),
      'Return requested',
    );
  }

  @Patch(':id/return')
  @RequirePermission('orders.update')
  async completeReturn(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: TransitionOrderDto) {
    return ApiResponse.ok(await this.orders.transition(user, id, OrderStatus.RETURNED, dto.note), 'Return completed');
  }

  @Patch(':id/pack')
  @RequirePermission('orders.pack')
  async pack(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: TransitionOrderDto) {
    return ApiResponse.ok(await this.orders.transition(user, id, OrderStatus.PACKED, dto.note), 'Order packed');
  }

  @Patch(':id/ship')
  @RequirePermission('orders.ship')
  async ship(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: TransitionOrderDto) {
    return ApiResponse.ok(
      await this.orders.transition(user, id, OrderStatus.SHIPPED, dto.note, {
        trackingNumber: dto.trackingNumber,
        carrier: dto.carrier,
      }),
      'Order shipped',
    );
  }

  @Patch(':id/deliver')
  @RequirePermission('orders.deliver')
  async deliver(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: TransitionOrderDto) {
    return ApiResponse.ok(await this.orders.transition(user, id, OrderStatus.DELIVERED, dto.note), 'Order delivered');
  }

  @Patch(':id/cancel')
  @RequirePermission('orders.cancel')
  async cancel(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: TransitionOrderDto) {
    return ApiResponse.ok(await this.orders.transition(user, id, OrderStatus.CANCELLED, dto.note), 'Order cancelled');
  }

  @Patch(':id/refund')
  @RequirePermission('orders.refund')
  async refund(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: TransitionOrderDto) {
    return ApiResponse.ok(await this.orders.transition(user, id, OrderStatus.REFUNDED, dto.note), 'Order refunded');
  }
}

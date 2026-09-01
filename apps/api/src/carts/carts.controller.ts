import { Body, Controller, Delete, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CartsService } from './carts.service';
import { CartQueryDto, CheckoutCartDto, UpsertCartItemDto } from './dto/cart.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';
import { invalid } from '../common/http/errors';

@ApiTags('carts')
@ApiBearerAuth()
@Controller('carts')
export class CartsController {
  constructor(private readonly carts: CartsService) {}

  @Get()
  @RequirePermission('orders.create')
  async get(@CurrentUser() user: AuthUser, @Query() query: CartQueryDto) {
    return ApiResponse.ok(await this.carts.get(user, query.customerId));
  }

  @Post('items')
  @RequirePermission('orders.create')
  async upsert(@CurrentUser() user: AuthUser, @Body() dto: UpsertCartItemDto) {
    return ApiResponse.ok(await this.carts.upsertItem(user, dto), 'Cart updated');
  }

  @Delete('items')
  @RequirePermission('orders.create')
  async remove(@CurrentUser() user: AuthUser, @Query() query: CartQueryDto) {
    if (!query.variantId) invalid('variantId is required');
    return ApiResponse.ok(await this.carts.removeItem(user, query.customerId, query.variantId), 'Item removed');
  }

  @Post('checkout')
  @RequirePermission('orders.create')
  async checkout(@CurrentUser() user: AuthUser, @Body() dto: CheckoutCartDto) {
    return ApiResponse.ok(await this.carts.checkout(user, dto), 'Order created from cart');
  }
}

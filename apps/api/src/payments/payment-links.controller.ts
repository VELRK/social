import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { PaymentLinksService } from './payment-links.service';
import { CheckoutPaymentLinkDto, CreatePaymentLinkDto, UpdatePaymentLinkDto } from './dto/payment-link.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('payment-links')
@Controller()
export class PaymentLinksController {
  constructor(private readonly links: PaymentLinksService) {}

  @Get('products/:productId/payment-links')
  @ApiBearerAuth()
  @RequirePermission('products.view')
  async list(@CurrentUser() user: AuthUser, @Param('productId') productId: string) {
    return ApiResponse.ok(await this.links.listForProduct(user, productId));
  }

  @Post('products/:productId/payment-links')
  @ApiBearerAuth()
  @RequirePermission('products.update')
  async create(
    @CurrentUser() user: AuthUser,
    @Param('productId') productId: string,
    @Body() dto: CreatePaymentLinkDto,
  ) {
    return ApiResponse.ok(await this.links.create(user, productId, dto), 'Payment link created');
  }

  @Patch('payment-links/:id')
  @ApiBearerAuth()
  @RequirePermission('products.update')
  async update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdatePaymentLinkDto) {
    return ApiResponse.ok(await this.links.update(user, id, dto), 'Payment link updated');
  }

  @Delete('payment-links/:id')
  @ApiBearerAuth()
  @RequirePermission('products.update')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.links.remove(user, id), 'Payment link deleted');
  }

  @Public()
  @SkipThrottle()
  @Get('pay/:code')
  async publicGet(@Param('code') code: string) {
    return ApiResponse.ok(await this.links.publicGet(code));
  }

  @Public()
  @SkipThrottle()
  @Post('pay/:code/checkout')
  async checkout(@Param('code') code: string, @Body() dto: CheckoutPaymentLinkDto) {
    return ApiResponse.ok(await this.links.checkout(code, dto), 'Checkout recorded');
  }
}

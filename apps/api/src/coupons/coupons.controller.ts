import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CouponsService } from './coupons.service';
import { CreateCouponDto, PreviewCouponDto, QueryCouponsDto, UpdateCouponDto } from './dto/coupon.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('coupons')
@ApiBearerAuth()
@Controller('coupons')
export class CouponsController {
  constructor(private readonly coupons: CouponsService) {}

  @Get()
  @RequirePermission('coupons.view')
  async list(@CurrentUser() user: AuthUser, @Query() query: QueryCouponsDto) {
    const result = await this.coupons.list(user, query);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }

  @Post('preview')
  @RequirePermission('orders.create')
  async preview(@CurrentUser() user: AuthUser, @Body() dto: PreviewCouponDto) {
    return ApiResponse.ok(await this.coupons.preview(user, dto));
  }

  @Get(':id')
  @RequirePermission('coupons.view')
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.coupons.findOne(user, id));
  }

  @Post()
  @RequirePermission('coupons.create')
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateCouponDto) {
    return ApiResponse.ok(await this.coupons.create(user, dto), 'Coupon created successfully');
  }

  @Patch(':id')
  @RequirePermission('coupons.update')
  async update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateCouponDto) {
    return ApiResponse.ok(await this.coupons.update(user, id, dto), 'Coupon updated successfully');
  }

  @Delete(':id')
  @RequirePermission('coupons.delete')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.coupons.remove(user, id), 'Coupon deleted');
  }
}

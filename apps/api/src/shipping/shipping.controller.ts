import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ShippingService } from './shipping.service';
import { CreateShippingMethodDto, QueryShippingDto, UpdateShippingMethodDto } from './dto/shipping.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('shipping')
@ApiBearerAuth()
@Controller('shipping-methods')
export class ShippingController {
  constructor(private readonly shipping: ShippingService) {}

  @Get()
  @RequirePermission('shipping.view')
  async list(@CurrentUser() user: AuthUser, @Query() query: QueryShippingDto) {
    const result = await this.shipping.listMethods(user, query);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }

  @Get(':id')
  @RequirePermission('shipping.view')
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.shipping.findMethod(user, id));
  }

  @Post()
  @RequirePermission('shipping.create')
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateShippingMethodDto) {
    return ApiResponse.ok(await this.shipping.createMethod(user, dto), 'Shipping method created');
  }

  @Patch(':id')
  @RequirePermission('shipping.update')
  async update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateShippingMethodDto) {
    return ApiResponse.ok(await this.shipping.updateMethod(user, id, dto), 'Shipping method updated');
  }
}

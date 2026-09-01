import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CustomersService } from './customers.service';
import {
  CreateCustomerDto,
  CustomerAddressDto,
  QueryCustomersDto,
  UpdateCustomerDto,
  WishlistDto,
} from './dto/customer.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('customers')
@ApiBearerAuth()
@Controller('customers')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  @RequirePermission('customers.view')
  async list(@CurrentUser() user: AuthUser, @Query() query: QueryCustomersDto) {
    const result = await this.customers.list(user, query);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }

  @Get(':id')
  @RequirePermission('customers.view')
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.customers.findOne(user, id));
  }

  @Post()
  @RequirePermission('customers.create')
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateCustomerDto) {
    return ApiResponse.ok(await this.customers.create(user, dto), 'Customer created successfully');
  }

  @Patch(':id')
  @RequirePermission('customers.update')
  async update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateCustomerDto) {
    return ApiResponse.ok(await this.customers.update(user, id, dto), 'Customer updated successfully');
  }

  @Delete(':id')
  @RequirePermission('customers.delete')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.customers.remove(user, id), 'Customer deleted');
  }

  @Post(':id/addresses')
  @RequirePermission('customers.update')
  async addAddress(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CustomerAddressDto,
  ) {
    return ApiResponse.ok(await this.customers.addAddress(user, id, dto), 'Address added');
  }

  @Delete(':id/addresses/:addressId')
  @RequirePermission('customers.update')
  async removeAddress(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('addressId') addressId: string,
  ) {
    return ApiResponse.ok(await this.customers.removeAddress(user, id, addressId), 'Address deleted');
  }

  @Post(':id/wishlist')
  @RequirePermission('customers.update')
  async addWishlist(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: WishlistDto) {
    return ApiResponse.ok(await this.customers.addWishlist(user, id, dto), 'Added to wishlist');
  }

  @Delete(':id/wishlist/:productId')
  @RequirePermission('customers.update')
  async removeWishlist(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('productId') productId: string,
  ) {
    return ApiResponse.ok(await this.customers.removeWishlist(user, id, productId), 'Removed from wishlist');
  }
}

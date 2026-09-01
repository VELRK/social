import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InventoryService } from './inventory.service';
import {
  AdjustStockDto,
  CreateWarehouseDto,
  QueryMovementsDto,
  QueryStockDto,
  QueryWarehousesDto,
  TransferStockDto,
  UpdateWarehouseDto,
} from './dto/inventory.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('inventory')
@ApiBearerAuth()
@Controller()
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Get('warehouses')
  @RequirePermission('inventory.view')
  async warehouses(@CurrentUser() user: AuthUser, @Query() query: QueryWarehousesDto) {
    const result = await this.inventory.listWarehouses(user, query);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }

  @Post('warehouses')
  @RequirePermission('inventory.create')
  async createWarehouse(@CurrentUser() user: AuthUser, @Body() dto: CreateWarehouseDto) {
    return ApiResponse.ok(await this.inventory.createWarehouse(user, dto), 'Warehouse created');
  }

  @Patch('warehouses/:id')
  @RequirePermission('inventory.update')
  async updateWarehouse(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateWarehouseDto,
  ) {
    return ApiResponse.ok(await this.inventory.updateWarehouse(user, id, dto), 'Warehouse updated');
  }

  @Delete('warehouses/:id')
  @RequirePermission('inventory.delete')
  async removeWarehouse(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.inventory.removeWarehouse(user, id), 'Warehouse deleted');
  }

  @Get('inventory/stock')
  @RequirePermission('inventory.view')
  async stock(@CurrentUser() user: AuthUser, @Query() query: QueryStockDto) {
    const result = await this.inventory.listStock(user, query);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }

  @Get('inventory/summary')
  @RequirePermission('inventory.view')
  async summary(@CurrentUser() user: AuthUser) {
    return ApiResponse.ok(await this.inventory.summary(user));
  }

  @Get('inventory/movements')
  @RequirePermission('inventory.view')
  async movements(@CurrentUser() user: AuthUser, @Query() query: QueryMovementsDto) {
    const result = await this.inventory.listMovements(user, query);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }

  @Post('inventory/adjust')
  @RequirePermission('inventory.adjust')
  async adjust(@CurrentUser() user: AuthUser, @Body() dto: AdjustStockDto) {
    return ApiResponse.ok(await this.inventory.adjust(user, dto), 'Stock adjusted');
  }

  @Post('inventory/transfer')
  @RequirePermission('inventory.update')
  async transfer(@CurrentUser() user: AuthUser, @Body() dto: TransferStockDto) {
    return ApiResponse.ok(await this.inventory.transfer(user, dto), 'Stock transferred');
  }
}

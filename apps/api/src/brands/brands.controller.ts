import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { BrandsService } from './brands.service';
import { CreateBrandDto, QueryBrandsDto, UpdateBrandDto } from './dto/brand.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('brands')
@ApiBearerAuth()
@Controller('brands')
export class BrandsController {
  constructor(private readonly brands: BrandsService) {}

  @Get()
  @RequirePermission('brands.view')
  async list(@CurrentUser() user: AuthUser, @Query() query: QueryBrandsDto) {
    const result = await this.brands.list(user, query);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }

  @Get(':id')
  @RequirePermission('brands.view')
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.brands.findOne(user, id));
  }

  @Post()
  @RequirePermission('brands.create')
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateBrandDto) {
    return ApiResponse.ok(await this.brands.create(user, dto), 'Brand created successfully');
  }

  @Patch(':id')
  @RequirePermission('brands.update')
  async update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateBrandDto) {
    return ApiResponse.ok(await this.brands.update(user, id, dto), 'Brand updated successfully');
  }

  @Patch(':id/activate')
  @RequirePermission('brands.update')
  async activate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.brands.setActive(user, id, true), 'Brand activated');
  }

  @Patch(':id/deactivate')
  @RequirePermission('brands.update')
  async deactivate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.brands.setActive(user, id, false), 'Brand deactivated');
  }

  @Delete(':id')
  @RequirePermission('brands.delete')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.brands.remove(user, id), 'Brand deleted');
  }
}

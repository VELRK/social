import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CategoriesService } from './categories.service';
import { CreateCategoryDto, QueryCategoriesDto, UpdateCategoryDto } from './dto/category.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('categories')
@ApiBearerAuth()
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  @RequirePermission('categories.view')
  async list(@CurrentUser() user: AuthUser, @Query() query: QueryCategoriesDto) {
    const result = await this.categories.list(user, query);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }

  @Get(':id')
  @RequirePermission('categories.view')
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.categories.findOne(user, id));
  }

  @Post()
  @RequirePermission('categories.create')
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateCategoryDto) {
    return ApiResponse.ok(await this.categories.create(user, dto), 'Category created successfully');
  }

  @Patch(':id')
  @RequirePermission('categories.update')
  async update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateCategoryDto) {
    return ApiResponse.ok(await this.categories.update(user, id, dto), 'Category updated successfully');
  }

  @Patch(':id/activate')
  @RequirePermission('categories.update')
  async activate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.categories.setActive(user, id, true), 'Category activated');
  }

  @Patch(':id/deactivate')
  @RequirePermission('categories.update')
  async deactivate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.categories.setActive(user, id, false), 'Category deactivated');
  }

  @Delete(':id')
  @RequirePermission('categories.delete')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.categories.remove(user, id), 'Category deleted');
  }
}

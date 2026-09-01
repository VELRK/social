import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ProductStatus } from '@prisma/client';
import { ProductsService } from './products.service';
import {
  CreateProductDto,
  ImportProductsDto,
  QueryProductsDto,
  UpdateProductDto,
  VariantInputDto,
} from './dto/product.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('products')
@ApiBearerAuth()
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  @RequirePermission('products.view')
  async list(@CurrentUser() user: AuthUser, @Query() query: QueryProductsDto) {
    const result = await this.products.list(user, query);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }

  @Get('export')
  @RequirePermission('products.export')
  async export(@CurrentUser() user: AuthUser) {
    return ApiResponse.ok(await this.products.exportAll(user), 'Export ready');
  }

  @Get(':id')
  @RequirePermission('products.view')
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.products.findOne(user, id));
  }

  @Post()
  @RequirePermission('products.create')
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateProductDto) {
    return ApiResponse.ok(await this.products.create(user, dto), 'Product created successfully');
  }

  @Post('import')
  @RequirePermission('products.import')
  async import(@CurrentUser() user: AuthUser, @Body() dto: ImportProductsDto) {
    const created = [];
    for (const item of dto.items) {
      created.push(await this.products.create(user, item));
    }
    return ApiResponse.ok({ count: created.length }, 'Products imported');
  }

  @Patch(':id')
  @RequirePermission('products.update')
  async update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateProductDto) {
    return ApiResponse.ok(await this.products.update(user, id, dto), 'Product updated successfully');
  }

  @Post(':id/duplicate')
  @RequirePermission('products.duplicate')
  async duplicate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.products.duplicate(user, id), 'Product duplicated');
  }

  @Patch(':id/publish')
  @RequirePermission('products.publish')
  async publish(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(
      await this.products.setStatus(user, id, ProductStatus.ACTIVE, 'PRODUCT_PUBLISHED'),
      'Product published',
    );
  }

  @Patch(':id/unpublish')
  @RequirePermission('products.unpublish')
  async unpublish(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(
      await this.products.setStatus(user, id, ProductStatus.INACTIVE, 'PRODUCT_UNPUBLISHED'),
      'Product unpublished',
    );
  }

  @Patch(':id/approve')
  @RequirePermission('products.approve')
  async approve(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(
      await this.products.setStatus(user, id, ProductStatus.ACTIVE, 'PRODUCT_APPROVED'),
      'Product approved',
    );
  }

  @Post(':id/variants')
  @RequirePermission('products.update')
  async upsertVariant(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: VariantInputDto,
  ) {
    return ApiResponse.ok(await this.products.upsertVariant(user, id, dto), 'Variant saved');
  }

  @Delete(':id/variants/:variantId')
  @RequirePermission('products.update')
  async removeVariant(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('variantId') variantId: string,
  ) {
    return ApiResponse.ok(await this.products.removeVariant(user, id, variantId), 'Variant deleted');
  }

  @Delete(':id')
  @RequirePermission('products.delete')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.products.remove(user, id), 'Product deleted');
  }
}

import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AttributesService } from './attributes.service';
import {
  CreateAttributeDto,
  CreateAttributeValueDto,
  QueryAttributesDto,
  UpdateAttributeDto,
  UpdateAttributeValueDto,
} from './dto/attribute.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('attributes')
@ApiBearerAuth()
@Controller('attributes')
export class AttributesController {
  constructor(private readonly attributes: AttributesService) {}

  @Get()
  @RequirePermission('attributes.view')
  async list(@CurrentUser() user: AuthUser, @Query() query: QueryAttributesDto) {
    const result = await this.attributes.list(user, query);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }

  @Get(':id')
  @RequirePermission('attributes.view')
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.attributes.findOne(user, id));
  }

  @Post()
  @RequirePermission('attributes.create')
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateAttributeDto) {
    return ApiResponse.ok(await this.attributes.create(user, dto), 'Attribute created successfully');
  }

  @Patch(':id')
  @RequirePermission('attributes.update')
  async update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateAttributeDto) {
    return ApiResponse.ok(await this.attributes.update(user, id, dto), 'Attribute updated successfully');
  }

  @Delete(':id')
  @RequirePermission('attributes.delete')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.attributes.remove(user, id), 'Attribute deleted');
  }

  @Post(':id/values')
  @RequirePermission('attributes.update')
  async addValue(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CreateAttributeValueDto,
  ) {
    return ApiResponse.ok(await this.attributes.addValue(user, id, dto), 'Value added');
  }

  @Patch(':id/values/:valueId')
  @RequirePermission('attributes.update')
  async updateValue(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('valueId') valueId: string,
    @Body() dto: UpdateAttributeValueDto,
  ) {
    return ApiResponse.ok(await this.attributes.updateValue(user, id, valueId, dto), 'Value updated');
  }

  @Delete(':id/values/:valueId')
  @RequirePermission('attributes.update')
  async removeValue(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('valueId') valueId: string,
  ) {
    return ApiResponse.ok(await this.attributes.removeValue(user, id, valueId), 'Value deleted');
  }
}

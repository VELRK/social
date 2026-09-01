import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RolesService } from './roles.service';
import { CreateRoleDto, SetRolePermissionsDto, UpdateRoleDto } from './dto/role.dto';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('roles')
@ApiBearerAuth()
@Controller('roles')
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  @Get()
  @RequirePermission('roles.view')
  async list(@CurrentUser() user: AuthUser, @Query() query: PaginationQueryDto) {
    const result = await this.roles.list(user, query);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }

  @Get(':id')
  @RequirePermission('roles.view')
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.roles.findOne(user, id));
  }

  @Post()
  @RequirePermission('roles.create')
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateRoleDto) {
    return ApiResponse.ok(await this.roles.create(user, dto), 'Role created successfully');
  }

  @Patch(':id')
  @RequirePermission('roles.update')
  async update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateRoleDto) {
    return ApiResponse.ok(await this.roles.update(user, id, dto), 'Role updated successfully');
  }

  @Put(':id/permissions')
  @RequirePermission('roles.update')
  async setPermissions(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: SetRolePermissionsDto,
  ) {
    return ApiResponse.ok(
      await this.roles.setPermissions(user, id, dto),
      'Role permissions updated',
    );
  }

  @Delete(':id')
  @RequirePermission('roles.delete')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.roles.remove(user, id), 'Role deleted');
  }
}

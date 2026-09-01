import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { TenantStatus } from '@prisma/client';
import { TenantsService } from './tenants.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { QueryTenantsDto } from './dto/query-tenants.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('tenants')
@ApiBearerAuth()
@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenants: TenantsService) {}

  @Get()
  @RequirePermission('tenants.view')
  async list(@CurrentUser() user: AuthUser, @Query() query: QueryTenantsDto) {
    const result = await this.tenants.list(user, query);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }

  @Get(':id')
  @RequirePermission('tenants.view')
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.tenants.findOne(user, id));
  }

  @Post()
  @RequirePermission('tenants.create')
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateTenantDto) {
    return ApiResponse.ok(await this.tenants.create(user, dto), 'Business created successfully');
  }

  @Patch(':id')
  @RequirePermission('tenants.update')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateTenantDto,
  ) {
    return ApiResponse.ok(await this.tenants.update(user, id, dto), 'Business updated successfully');
  }

  @Patch(':id/suspend')
  @RequirePermission('tenants.suspend')
  async suspend(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(
      await this.tenants.setStatus(user, id, TenantStatus.SUSPENDED),
      'Business suspended',
    );
  }

  @Patch(':id/activate')
  @RequirePermission('tenants.activate')
  async activate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(
      await this.tenants.setStatus(user, id, TenantStatus.ACTIVE),
      'Business activated',
    );
  }

  @Delete(':id')
  @RequirePermission('tenants.delete')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.tenants.remove(user, id), 'Business deleted');
  }
}

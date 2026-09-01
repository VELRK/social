import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PlansService } from './plans.service';
import { CreatePlanDto, QueryPlansDto, UpdatePlanDto } from './dto/billing.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('plans')
@Controller('plans')
export class PlansController {
  constructor(private readonly plans: PlansService) {}

  @Public()
  @Get('catalog')
  async catalog(@Query() query: QueryPlansDto) {
    const result = await this.plans.list({ ...query, page: query.page || 1, pageSize: query.pageSize || 20 }, true);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }

  @Get()
  @ApiBearerAuth()
  @RequirePermission('plans.view')
  async list(@Query() query: QueryPlansDto) {
    const result = await this.plans.list(query);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }

  @Get(':id')
  @ApiBearerAuth()
  @RequirePermission('plans.view')
  async get(@Param('id') id: string) {
    return ApiResponse.ok(await this.plans.findOne(id));
  }

  @Post()
  @ApiBearerAuth()
  @RequirePermission('plans.create')
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreatePlanDto) {
    return ApiResponse.ok(await this.plans.create(user, dto), 'Plan created successfully');
  }

  @Patch(':id')
  @ApiBearerAuth()
  @RequirePermission('plans.update')
  async update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdatePlanDto) {
    return ApiResponse.ok(await this.plans.update(user, id, dto), 'Plan updated successfully');
  }

  @Delete(':id')
  @ApiBearerAuth()
  @RequirePermission('plans.delete')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.plans.remove(user, id), 'Plan deleted');
  }
}

import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { FeatureFlagsService } from './feature-flags.service';
import { UpsertFeatureFlagDto } from './dto/billing.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('feature-flags')
@ApiBearerAuth()
@Controller('feature-flags')
export class FeatureFlagsController {
  constructor(private readonly flags: FeatureFlagsService) {}

  @Get()
  @RequirePermission('feature_flags.view')
  async list(@CurrentUser() user: AuthUser) {
    return ApiResponse.ok({
      catalog: await this.flags.catalog(),
      items: await this.flags.list(user),
      entitlements: await this.flags.snapshot(user),
    });
  }

  @Put()
  @RequirePermission('feature_flags.update')
  async upsert(@CurrentUser() user: AuthUser, @Body() dto: UpsertFeatureFlagDto) {
    return ApiResponse.ok(await this.flags.upsert(user, dto), 'Feature flag saved');
  }
}

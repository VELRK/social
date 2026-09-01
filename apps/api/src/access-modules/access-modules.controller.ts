import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AccessModulesService } from './access-modules.service';
import { UpdateModuleDto } from './dto/update-module.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('modules')
@ApiBearerAuth()
@Controller('modules')
export class AccessModulesController {
  constructor(private readonly modules: AccessModulesService) {}

  @Get()
  @RequirePermission('modules.view')
  async list() {
    return ApiResponse.ok(await this.modules.list());
  }

  @Patch(':id')
  @RequirePermission('modules.update')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateModuleDto,
  ) {
    return ApiResponse.ok(await this.modules.update(user, id, dto), 'Module updated');
  }
}

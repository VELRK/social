import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('permissions')
@ApiBearerAuth()
@Controller('permissions')
export class PermissionsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermission('permissions.view')
  async list(@CurrentUser() user: AuthUser) {
    const modules = await this.prisma.accessModule.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      include: {
        actions: { orderBy: { sortOrder: 'asc' } },
        permissions: { include: { action: true } },
      },
    });
    const scoped = modules.filter((mod) => {
      if (mod.scope === 'BOTH') return true;
      return user.isPlatformTenant ? mod.scope === 'PLATFORM' : mod.scope === 'TENANT';
    });
    return ApiResponse.ok(
      scoped.map((mod) => ({
        id: mod.id,
        code: mod.code,
        name: mod.name,
        icon: mod.icon,
        scope: mod.scope,
        actions: mod.actions.map((action) => {
          const permission = mod.permissions.find((p) => p.actionId === action.id);
          return {
            id: action.id,
            code: action.code,
            name: action.name,
            permissionId: permission?.id ?? null,
            permissionCode: permission?.code ?? `${mod.code}.${action.code}`,
          };
        }),
      })),
    );
  }
}

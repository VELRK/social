import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsObject, IsString } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';
import { AuditService } from '../audit/audit.service';

class UpsertSettingDto {
  @IsString()
  groupKey!: string;

  @IsString()
  key!: string;

  @IsObject()
  value!: object;
}

@ApiTags('settings')
@ApiBearerAuth()
@Controller('settings')
export class SettingsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @RequirePermission('settings.view')
  async list(@CurrentUser() user: AuthUser) {
    const items = await this.prisma.setting.findMany({
      where: { tenantId: user.tenantId },
      orderBy: [{ groupKey: 'asc' }, { key: 'asc' }],
    });
    return ApiResponse.ok(items);
  }

  @Put()
  @RequirePermission('settings.update')
  async upsert(@CurrentUser() user: AuthUser, @Body() dto: UpsertSettingDto) {
    const row = await this.prisma.setting.upsert({
      where: {
        tenantId_groupKey_key: {
          tenantId: user.tenantId,
          groupKey: dto.groupKey,
          key: dto.key,
        },
      },
      update: { value: dto.value },
      create: {
        tenantId: user.tenantId,
        groupKey: dto.groupKey,
        key: dto.key,
        value: dto.value,
      },
    });
    await this.audit.record({
      action: 'SETTING_UPDATED',
      module: 'settings',
      entityType: 'Setting',
      entityId: row.id,
      tenantId: user.tenantId,
      newValues: dto as object,
    });
    return ApiResponse.ok(row, 'Setting saved');
  }
}

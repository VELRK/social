import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuditService } from './audit.service';
import { QueryAuditDto } from './dto/query-audit.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('audit')
@ApiBearerAuth()
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @RequirePermission('audit.view')
  async list(@CurrentUser() user: AuthUser, @Query() query: QueryAuditDto) {
    const result = await this.audit.list(user.tenantId, user.isPlatformTenant, query);
    return ApiResponse.paginated(result.items, result.total, query.page, query.pageSize);
  }

  @Get(':id')
  @RequirePermission('audit.view')
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const row = await this.audit.findOne(user.tenantId, user.isPlatformTenant, id);
    if (!row) {
      throw new NotFoundException({ message: 'Audit log not found', error_code: 'NOT_FOUND' });
    }
    return ApiResponse.ok(row);
  }
}

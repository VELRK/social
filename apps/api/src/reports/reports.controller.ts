import { Controller, Get, Param, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ReportsService } from './reports.service';
import { QueryReportsDto } from './dto/query-reports.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('reports')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get(':kind')
  @RequirePermission('reports.view')
  async get(
    @CurrentUser() user: AuthUser,
    @Param('kind') kind: string,
    @Query() query: QueryReportsDto,
  ) {
    return ApiResponse.ok(await this.reports.run(user, kind, query));
  }

  @Get(':kind/export')
  @RequirePermission('reports.export')
  async export(
    @CurrentUser() user: AuthUser,
    @Param('kind') kind: string,
    @Query() query: QueryReportsDto,
    @Res() res: Response,
  ) {
    const csv = await this.reports.exportCsv(user, kind, query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${kind}-report.csv"`);
    res.send(csv);
  }
}

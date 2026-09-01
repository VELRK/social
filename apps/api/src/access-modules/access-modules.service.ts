import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { UpdateModuleDto } from './dto/update-module.dto';
import { AuthUser } from '../auth/auth.types';

@Injectable()
export class AccessModulesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  list() {
    return this.prisma.accessModule.findMany({
      orderBy: { sortOrder: 'asc' },
      include: {
        actions: { orderBy: { sortOrder: 'asc' } },
        children: { orderBy: { sortOrder: 'asc' } },
      },
    });
  }

  async update(actor: AuthUser, id: string, dto: UpdateModuleDto) {
    const current = await this.prisma.accessModule.findUnique({ where: { id } });
    if (!current) {
      throw new NotFoundException({ message: 'Module not found', error_code: 'NOT_FOUND' });
    }
    const updated = await this.prisma.accessModule.update({ where: { id }, data: dto });
    await this.audit.record({
      action: 'MODULE_UPDATED',
      module: 'modules',
      entityType: 'AccessModule',
      entityId: id,
      tenantId: actor.tenantId,
      oldValues: current,
      newValues: dto as object,
    });
    return updated;
  }
}

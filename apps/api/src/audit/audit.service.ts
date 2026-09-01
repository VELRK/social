import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { getRequestStore } from '../common/request-context';

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: {
    action: string;
    module?: string;
    entityType?: string;
    entityId?: string;
    tenantId?: string | null;
    userId?: string | null;
    oldValues?: Prisma.InputJsonValue;
    newValues?: Prisma.InputJsonValue;
  }) {
    const store = getRequestStore();
    await this.prisma.auditLog.create({
      data: {
        action: input.action,
        module: input.module,
        entityType: input.entityType,
        entityId: input.entityId,
        tenantId: input.tenantId ?? store?.tenantId ?? null,
        userId: input.userId ?? store?.userId ?? null,
        oldValues: input.oldValues,
        newValues: input.newValues,
        ipAddress: store?.ipAddress,
        userAgent: store?.userAgent,
        requestId: store?.requestId,
      },
    });
  }

  async list(
    tenantId: string,
    isPlatformTenant: boolean,
    query: { page: number; pageSize: number; search?: string; module?: string },
  ) {
    const where: Prisma.AuditLogWhereInput = isPlatformTenant
      ? {}
      : { tenantId };
    if (query.module) {
      where.module = query.module;
    }
    if (query.search) {
      where.OR = [
        { action: { contains: query.search } },
        { entityType: { contains: query.search } },
        { entityId: { contains: query.search } },
      ];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: {
          user: {
            select: { id: true, email: true, firstName: true, lastName: true },
          },
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { items, total };
  }

  async findOne(tenantId: string, isPlatformTenant: boolean, id: string) {
    return this.prisma.auditLog.findFirst({
      where: isPlatformTenant ? { id } : { id, tenantId },
      include: {
        user: {
          select: { id: true, email: true, firstName: true, lastName: true },
        },
      },
    });
  }
}

import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { syncModuleCatalog } from './sync-catalog';

@Injectable()
export class RbacService implements OnModuleInit {
  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await syncModuleCatalog(this.prisma);
  }

  async getEffectivePermissions(userId: string, tenantId: string): Promise<string[]> {
    const userRoles = await this.prisma.userRole.findMany({
      where: { userId, tenantId },
      include: {
        role: {
          include: {
            rolePermissions: { include: { permission: true } },
          },
        },
      },
    });

    const codes = new Set<string>();
    for (const assignment of userRoles) {
      if (!assignment.role.isActive || assignment.role.deletedAt) {
        continue;
      }
      for (const rp of assignment.role.rolePermissions) {
        codes.add(rp.permission.code);
      }
    }
    return [...codes].sort();
  }

  async getRoleCodes(userId: string, tenantId: string): Promise<string[]> {
    const rows = await this.prisma.userRole.findMany({
      where: { userId, tenantId },
      include: { role: true },
    });
    return rows.filter((r) => r.role.isActive && !r.role.deletedAt).map((r) => r.role.code);
  }

  hasPermission(granted: string[], required: string[]) {
    return required.every((code) => granted.includes(code));
  }
}

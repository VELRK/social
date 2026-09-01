import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, RoleScope } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth.types';
import { CreateRoleDto, SetRolePermissionsDto, UpdateRoleDto } from './dto/role.dto';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';

@Injectable()
export class RolesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(actor: AuthUser, query: PaginationQueryDto) {
    const where: Prisma.RoleWhereInput = { tenantId: actor.tenantId, deletedAt: null };
    if (query.search) {
      where.OR = [{ name: { contains: query.search } }, { code: { contains: query.search } }];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.role.findMany({
        where,
        orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: {
          _count: { select: { rolePermissions: true, userRoles: true } },
        },
      }),
      this.prisma.role.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async findOne(actor: AuthUser, id: string) {
    const role = await this.prisma.role.findFirst({
      where: { id, tenantId: actor.tenantId, deletedAt: null },
      include: {
        rolePermissions: { include: { permission: true } },
      },
    });
    if (!role) {
      throw new NotFoundException({ message: 'Role not found', error_code: 'NOT_FOUND' });
    }
    return {
      ...role,
      permissionIds: role.rolePermissions.map((rp) => rp.permissionId),
      permissions: role.rolePermissions.map((rp) => rp.permission),
    };
  }

  async create(actor: AuthUser, dto: CreateRoleDto) {
    const code = (dto.code ?? dto.name).trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_');
    const exists = await this.prisma.role.findUnique({
      where: { tenantId_code: { tenantId: actor.tenantId, code } },
    });
    if (exists && !exists.deletedAt) {
      throw new ConflictException({ message: 'Role code already exists', error_code: 'CONFLICT' });
    }
    const role = await this.prisma.$transaction(async (tx) => {
      const created = await tx.role.create({
        data: {
          tenantId: actor.tenantId,
          code,
          name: dto.name,
          description: dto.description,
          scope: actor.isPlatformTenant ? RoleScope.PLATFORM : RoleScope.TENANT,
          isSystem: false,
        },
      });
      if (dto.permissionIds?.length) {
        await this.replacePermissions(tx, actor, created.id, dto.permissionIds);
      }
      return created;
    });
    await this.audit.record({
      action: 'ROLE_CREATED',
      module: 'roles',
      entityType: 'Role',
      entityId: role.id,
      tenantId: actor.tenantId,
      newValues: { name: dto.name, code, permissionIds: dto.permissionIds ?? [] },
    });
    return this.findOne(actor, role.id);
  }

  async update(actor: AuthUser, id: string, dto: UpdateRoleDto) {
    const current = await this.findOne(actor, id);
    const updated = await this.prisma.role.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        isActive: dto.isActive,
      },
    });
    await this.audit.record({
      action: 'ROLE_UPDATED',
      module: 'roles',
      entityType: 'Role',
      entityId: id,
      tenantId: actor.tenantId,
      oldValues: { name: current.name, isActive: current.isActive },
      newValues: dto as object,
    });
    return updated;
  }

  async setPermissions(actor: AuthUser, id: string, dto: SetRolePermissionsDto) {
    const current = await this.findOne(actor, id);
    await this.prisma.$transaction(async (tx) => {
      await this.replacePermissions(tx, actor, id, dto.permissionIds);
    });
    await this.audit.record({
      action: 'PERMISSION_CHANGED',
      module: 'roles',
      entityType: 'Role',
      entityId: id,
      tenantId: actor.tenantId,
      oldValues: { permissionIds: current.permissionIds },
      newValues: { permissionIds: dto.permissionIds },
    });
    return this.findOne(actor, id);
  }

  async remove(actor: AuthUser, id: string) {
    const role = await this.findOne(actor, id);
    if (role.isSystem) {
      throw new BadRequestException({
        message: 'System roles cannot be deleted',
        error_code: 'VALIDATION_ERROR',
      });
    }
    const assigned = await this.prisma.userRole.count({ where: { roleId: id } });
    if (assigned > 0) {
      throw new BadRequestException({
        message: 'Reassign users before deleting this role',
        error_code: 'HAS_DEPENDENCIES',
      });
    }
    await this.prisma.role.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });
    await this.audit.record({
      action: 'ROLE_DELETED',
      module: 'roles',
      entityType: 'Role',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return { id };
  }

  private async replacePermissions(
    tx: Prisma.TransactionClient,
    actor: AuthUser,
    roleId: string,
    permissionIds: string[],
  ) {
    const unique = [...new Set(permissionIds)];
    const permissions = await tx.permission.findMany({
      where: { id: { in: unique } },
      include: { module: true },
    });
    if (permissions.length !== unique.length) {
      throw new BadRequestException({
        message: 'One or more permissions are invalid',
        error_code: 'VALIDATION_ERROR',
      });
    }
    for (const permission of permissions) {
      const scope = permission.module.scope;
      if (actor.isPlatformTenant) {
        if (scope === 'TENANT') {
          throw new BadRequestException({
            message: `Permission ${permission.code} is not available on the platform`,
            error_code: 'VALIDATION_ERROR',
          });
        }
      } else if (scope === 'PLATFORM') {
        throw new BadRequestException({
          message: `Permission ${permission.code} is platform-only`,
          error_code: 'VALIDATION_ERROR',
        });
      }
    }
    await tx.rolePermission.deleteMany({ where: { roleId } });
    if (unique.length) {
      await tx.rolePermission.createMany({
        data: unique.map((permissionId) => ({ roleId, permissionId })),
      });
    }
  }
}

import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, RoleScope, TenantStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { QueryTenantsDto } from './dto/query-tenants.dto';
import { AuthUser } from '../auth/auth.types';
import { SubscriptionsService } from '../billing/subscriptions.service';

@Injectable()
export class TenantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  async list(actor: AuthUser, query: QueryTenantsDto) {
    if (!actor.isPlatformTenant) {
      throw new NotFoundException({ message: 'Businesses not found', error_code: 'NOT_FOUND' });
    }
    const where: Prisma.TenantWhereInput = { deletedAt: null, isPlatform: false };
    if (query.search) {
      where.OR = [
        { name: { contains: query.search } },
        { slug: { contains: query.search } },
        { email: { contains: query.search } },
      ];
    }
    if (query.status) where.status = query.status;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.tenant.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.tenant.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async findOne(actor: AuthUser, id: string) {
    const tenant = await this.prisma.tenant.findFirst({
      where: actor.isPlatformTenant
        ? { id, deletedAt: null }
        : { id: actor.tenantId, deletedAt: null },
    });
    if (!tenant || (!actor.isPlatformTenant && tenant.id !== actor.tenantId)) {
      throw new NotFoundException({ message: 'Business not found', error_code: 'NOT_FOUND' });
    }
    return tenant;
  }

  async create(actor: AuthUser, dto: CreateTenantDto) {
    const slug = dto.slug.toLowerCase();
    const exists = await this.prisma.tenant.findUnique({ where: { slug } });
    if (exists) {
      throw new ConflictException({ message: 'Business slug already exists', error_code: 'CONFLICT' });
    }
    const tenant = await this.provision(dto);
    if (dto.planCode) {
      const plan = await this.prisma.plan.findFirst({
        where: { code: dto.planCode.trim().toUpperCase(), deletedAt: null, isActive: true },
      });
      if (plan) await this.subscriptions.startForTenant(tenant.id, plan.id, true);
    }
    await this.audit.record({
      action: 'TENANT_CREATED',
      module: 'tenants',
      entityType: 'Tenant',
      entityId: tenant.id,
      tenantId: actor.tenantId,
      newValues: { name: tenant.name, slug: tenant.slug },
    });
    return tenant;
  }

  async update(actor: AuthUser, id: string, dto: UpdateTenantDto) {
    const current = await this.findOne(actor, id);
    if (current.isPlatform && dto.status && dto.status !== TenantStatus.ACTIVE) {
      throw new BadRequestException({
        message: 'The platform tenant cannot be deactivated this way',
        error_code: 'VALIDATION_ERROR',
      });
    }
    const updated = await this.prisma.tenant.update({
      where: { id: current.id },
      data: dto,
    });
    await this.audit.record({
      action: 'TENANT_UPDATED',
      module: 'tenants',
      entityType: 'Tenant',
      entityId: current.id,
      tenantId: actor.tenantId,
      oldValues: current,
      newValues: dto as object,
    });
    return updated;
  }

  async setStatus(actor: AuthUser, id: string, status: TenantStatus) {
    const current = await this.findOne(actor, id);
    if (current.isPlatform) {
      throw new BadRequestException({
        message: 'The platform tenant cannot be suspended',
        error_code: 'VALIDATION_ERROR',
      });
    }
    const updated = await this.prisma.tenant.update({
      where: { id },
      data: { status },
    });
    await this.audit.record({
      action: status === TenantStatus.SUSPENDED ? 'TENANT_SUSPENDED' : 'TENANT_ACTIVATED',
      module: 'tenants',
      entityType: 'Tenant',
      entityId: id,
      tenantId: actor.tenantId,
      newValues: { status },
    });
    return updated;
  }

  async remove(actor: AuthUser, id: string) {
    const current = await this.findOne(actor, id);
    if (current.isPlatform) {
      throw new BadRequestException({
        message: 'The platform tenant cannot be deleted',
        error_code: 'VALIDATION_ERROR',
      });
    }
    await this.prisma.tenant.update({
      where: { id },
      data: { deletedAt: new Date(), status: TenantStatus.CANCELLED },
    });
    await this.audit.record({
      action: 'TENANT_DELETED',
      module: 'tenants',
      entityType: 'Tenant',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return { id };
  }

  async provision(dto: CreateTenantDto) {
    const slug = dto.slug.toLowerCase();
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.tenant.create({
        data: {
          name: dto.name,
          slug,
          legalName: dto.legalName,
          email: dto.email,
          phone: dto.phone,
          timezone: dto.timezone ?? 'Asia/Kolkata',
          currency: dto.currency ?? 'INR',
          status: TenantStatus.ACTIVE,
          isPlatform: false,
        },
      });
      await this.cloneSystemRoles(tx, created.id);
      await tx.warehouse.create({
        data: {
          tenantId: created.id,
          code: 'MAIN',
          name: 'Main warehouse',
          isDefault: true,
          isActive: true,
        },
      });
      return created;
    });
  }

  private async cloneSystemRoles(tx: Prisma.TransactionClient, tenantId: string) {
    const demo = await tx.tenant.findUnique({ where: { slug: 'demo' } });
    const sourceTenantId = demo?.id;
    if (!sourceTenantId) {
      return;
    }
    const templates = await tx.role.findMany({
      where: { tenantId: sourceTenantId, isSystem: true, scope: RoleScope.TENANT, deletedAt: null },
      include: { rolePermissions: true },
    });
    for (const template of templates) {
      const role = await tx.role.create({
        data: {
          tenantId,
          code: template.code,
          name: template.name,
          description: template.description,
          scope: RoleScope.TENANT,
          isSystem: true,
          isActive: true,
        },
      });
      if (template.rolePermissions.length) {
        await tx.rolePermission.createMany({
          data: template.rolePermissions.map((rp) => ({
            roleId: role.id,
            permissionId: rp.permissionId,
          })),
        });
      }
    }
  }
}

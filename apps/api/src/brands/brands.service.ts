import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth.types';
import { CreateBrandDto, QueryBrandsDto, UpdateBrandDto } from './dto/brand.dto';
import { invalid, notFound } from '../common/http/errors';
import { slugify, uniqueSlug } from '../common/utils/slug';

@Injectable()
export class BrandsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(actor: AuthUser, query: QueryBrandsDto) {
    const where: Prisma.BrandWhereInput = { tenantId: actor.tenantId, deletedAt: null };
    if (query.search) {
      where.OR = [{ name: { contains: query.search } }, { slug: { contains: query.search } }];
    }
    if (query.isActive !== undefined) where.isActive = query.isActive;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.brand.findMany({
        where,
        orderBy: { name: 'asc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.brand.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async findOne(actor: AuthUser, id: string) {
    const row = await this.prisma.brand.findFirst({
      where: { id, tenantId: actor.tenantId, deletedAt: null },
    });
    if (!row) notFound('Brand not found');
    return row;
  }

  async create(actor: AuthUser, dto: CreateBrandDto) {
    const slug = await uniqueSlug(dto.slug || dto.name, (s) => this.slugTaken(actor.tenantId, s));
    const row = await this.prisma.brand.create({
      data: {
        tenantId: actor.tenantId,
        name: dto.name.trim(),
        slug,
        description: dto.description,
        logoUrl: dto.logoUrl,
        website: dto.website,
        isActive: dto.isActive ?? true,
      },
    });
    await this.audit.record({
      action: 'BRAND_CREATED',
      module: 'brands',
      entityType: 'Brand',
      entityId: row.id,
      tenantId: actor.tenantId,
      newValues: { name: row.name },
    });
    return row;
  }

  async update(actor: AuthUser, id: string, dto: UpdateBrandDto) {
    const current = await this.findOne(actor, id);
    let slug = current.slug;
    if (dto.slug || dto.name) {
      slug = await uniqueSlug(dto.slug || dto.name || current.name, (s) =>
        this.slugTaken(actor.tenantId, s, id),
      );
    }
    const row = await this.prisma.brand.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        slug,
        description: dto.description,
        logoUrl: dto.logoUrl,
        website: dto.website,
        isActive: dto.isActive,
      },
    });
    await this.audit.record({
      action: 'BRAND_UPDATED',
      module: 'brands',
      entityType: 'Brand',
      entityId: id,
      tenantId: actor.tenantId,
      oldValues: current,
      newValues: dto as object,
    });
    return row;
  }

  async setActive(actor: AuthUser, id: string, isActive: boolean) {
    await this.findOne(actor, id);
    const row = await this.prisma.brand.update({ where: { id }, data: { isActive } });
    await this.audit.record({
      action: isActive ? 'BRAND_ACTIVATED' : 'BRAND_DEACTIVATED',
      module: 'brands',
      entityType: 'Brand',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return row;
  }

  async remove(actor: AuthUser, id: string) {
    await this.findOne(actor, id);
    const used = await this.prisma.product.count({ where: { brandId: id, deletedAt: null } });
    if (used) invalid('Brand is assigned to products and cannot be deleted');
    await this.prisma.brand.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
    await this.audit.record({
      action: 'BRAND_DELETED',
      module: 'brands',
      entityType: 'Brand',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return { id };
  }

  private async slugTaken(tenantId: string, slug: string, excludeId?: string) {
    const row = await this.prisma.brand.findFirst({
      where: { tenantId, slug: slugify(slug), deletedAt: null, ...(excludeId ? { id: { not: excludeId } } : {}) },
    });
    return Boolean(row);
  }
}

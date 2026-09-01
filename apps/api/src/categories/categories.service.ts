import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth.types';
import { CreateCategoryDto, QueryCategoriesDto, UpdateCategoryDto } from './dto/category.dto';
import { invalid, notFound } from '../common/http/errors';
import { slugify, uniqueSlug } from '../common/utils/slug';

@Injectable()
export class CategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(actor: AuthUser, query: QueryCategoriesDto) {
    const where: Prisma.CategoryWhereInput = { tenantId: actor.tenantId, deletedAt: null };
    if (query.search) {
      where.OR = [
        { name: { contains: query.search } },
        { slug: { contains: query.search } },
      ];
    }
    if (query.parentId) where.parentId = query.parentId;
    if (query.isActive !== undefined) where.isActive = query.isActive;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.category.findMany({
        where,
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: { parent: { select: { id: true, name: true } } },
      }),
      this.prisma.category.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async findOne(actor: AuthUser, id: string) {
    const row = await this.prisma.category.findFirst({
      where: { id, tenantId: actor.tenantId, deletedAt: null },
      include: { parent: { select: { id: true, name: true } } },
    });
    if (!row) notFound('Category not found');
    return row;
  }

  async create(actor: AuthUser, dto: CreateCategoryDto) {
    if (dto.parentId) await this.assertParent(actor.tenantId, dto.parentId);
    const slug = await uniqueSlug(dto.slug || dto.name, (s) => this.slugTaken(actor.tenantId, s));
    const row = await this.prisma.category.create({
      data: {
        tenantId: actor.tenantId,
        name: dto.name.trim(),
        slug,
        description: dto.description,
        parentId: dto.parentId,
        imageUrl: dto.imageUrl,
        seoTitle: dto.seoTitle,
        seoDescription: dto.seoDescription,
        sortOrder: dto.sortOrder ?? 0,
        isActive: dto.isActive ?? true,
      },
    });
    await this.audit.record({
      action: 'CATEGORY_CREATED',
      module: 'categories',
      entityType: 'Category',
      entityId: row.id,
      tenantId: actor.tenantId,
      newValues: { name: row.name, slug: row.slug },
    });
    return row;
  }

  async update(actor: AuthUser, id: string, dto: UpdateCategoryDto) {
    const current = await this.findOne(actor, id);
    if (dto.parentId === id) invalid('A category cannot be its own parent');
    if (dto.parentId) await this.assertParent(actor.tenantId, dto.parentId, id);
    let slug = current.slug;
    if (dto.slug || dto.name) {
      slug = await uniqueSlug(dto.slug || dto.name || current.name, (s) =>
        this.slugTaken(actor.tenantId, s, id),
      );
    }
    const row = await this.prisma.category.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        slug,
        description: dto.description,
        parentId: dto.parentId === undefined ? undefined : dto.parentId,
        imageUrl: dto.imageUrl,
        seoTitle: dto.seoTitle,
        seoDescription: dto.seoDescription,
        sortOrder: dto.sortOrder,
        isActive: dto.isActive,
      },
    });
    await this.audit.record({
      action: 'CATEGORY_UPDATED',
      module: 'categories',
      entityType: 'Category',
      entityId: id,
      tenantId: actor.tenantId,
      oldValues: current,
      newValues: dto as object,
    });
    return row;
  }

  async setActive(actor: AuthUser, id: string, isActive: boolean) {
    await this.findOne(actor, id);
    const row = await this.prisma.category.update({ where: { id }, data: { isActive } });
    await this.audit.record({
      action: isActive ? 'CATEGORY_ACTIVATED' : 'CATEGORY_DEACTIVATED',
      module: 'categories',
      entityType: 'Category',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return row;
  }

  async remove(actor: AuthUser, id: string) {
    await this.findOne(actor, id);
    const [childCount, productCount] = await Promise.all([
      this.prisma.category.count({ where: { parentId: id, deletedAt: null } }),
      this.prisma.product.count({ where: { categoryId: id, deletedAt: null } }),
    ]);
    if (childCount) invalid('Remove or reassign child categories first');
    if (productCount) invalid('Category is assigned to products and cannot be deleted');
    await this.prisma.category.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
    await this.audit.record({
      action: 'CATEGORY_DELETED',
      module: 'categories',
      entityType: 'Category',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return { id };
  }

  private async assertParent(tenantId: string, parentId: string, selfId?: string) {
    const parent = await this.prisma.category.findFirst({
      where: { id: parentId, tenantId, deletedAt: null },
    });
    if (!parent) notFound('Parent category not found');
    if (selfId && parentId === selfId) invalid('A category cannot be its own parent');
  }

  private async slugTaken(tenantId: string, slug: string, excludeId?: string) {
    const row = await this.prisma.category.findFirst({
      where: { tenantId, slug: slugify(slug), deletedAt: null, ...(excludeId ? { id: { not: excludeId } } : {}) },
    });
    return Boolean(row);
  }
}

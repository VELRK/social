import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth.types';
import {
  CreateAttributeDto,
  CreateAttributeValueDto,
  QueryAttributesDto,
  UpdateAttributeDto,
  UpdateAttributeValueDto,
} from './dto/attribute.dto';
import { invalid, notFound } from '../common/http/errors';
import { slugify, uniqueSlug } from '../common/utils/slug';

@Injectable()
export class AttributesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(actor: AuthUser, query: QueryAttributesDto) {
    const where: Prisma.AttributeWhereInput = { tenantId: actor.tenantId, deletedAt: null };
    if (query.search) {
      where.OR = [{ name: { contains: query.search } }, { code: { contains: query.search } }];
    }
    if (query.isVariant !== undefined) where.isVariant = query.isVariant;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.attribute.findMany({
        where,
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: { values: { orderBy: { sortOrder: 'asc' } } },
      }),
      this.prisma.attribute.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async findOne(actor: AuthUser, id: string) {
    const row = await this.prisma.attribute.findFirst({
      where: { id, tenantId: actor.tenantId, deletedAt: null },
      include: { values: { orderBy: { sortOrder: 'asc' } } },
    });
    if (!row) notFound('Attribute not found');
    return row;
  }

  async create(actor: AuthUser, dto: CreateAttributeDto) {
    const code = slugify(dto.code || dto.name).replace(/-/g, '_');
    const taken = await this.prisma.attribute.findFirst({
      where: { tenantId: actor.tenantId, code, deletedAt: null },
    });
    if (taken) invalid('Attribute code already exists');
    const row = await this.prisma.attribute.create({
      data: {
        tenantId: actor.tenantId,
        name: dto.name.trim(),
        code,
        dataType: dto.dataType ?? 'SELECT',
        isVariant: dto.isVariant ?? false,
        isFilterable: dto.isFilterable ?? true,
        isRequired: dto.isRequired ?? false,
        sortOrder: dto.sortOrder ?? 0,
      },
      include: { values: true },
    });
    await this.audit.record({
      action: 'ATTRIBUTE_CREATED',
      module: 'attributes',
      entityType: 'Attribute',
      entityId: row.id,
      tenantId: actor.tenantId,
      newValues: { name: row.name, code: row.code },
    });
    return row;
  }

  async update(actor: AuthUser, id: string, dto: UpdateAttributeDto) {
    const current = await this.findOne(actor, id);
    const row = await this.prisma.attribute.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        dataType: dto.dataType,
        isVariant: dto.isVariant,
        isFilterable: dto.isFilterable,
        isRequired: dto.isRequired,
        sortOrder: dto.sortOrder,
      },
      include: { values: { orderBy: { sortOrder: 'asc' } } },
    });
    await this.audit.record({
      action: 'ATTRIBUTE_UPDATED',
      module: 'attributes',
      entityType: 'Attribute',
      entityId: id,
      tenantId: actor.tenantId,
      oldValues: current,
      newValues: dto as object,
    });
    return row;
  }

  async remove(actor: AuthUser, id: string) {
    await this.findOne(actor, id);
    const [productUse, variantUse] = await Promise.all([
      this.prisma.productAttribute.count({ where: { attributeId: id } }),
      this.prisma.variantAttribute.count({ where: { attributeId: id } }),
    ]);
    if (productUse || variantUse) invalid('Attribute is in use and cannot be deleted');
    await this.prisma.attribute.update({ where: { id }, data: { deletedAt: new Date() } });
    await this.audit.record({
      action: 'ATTRIBUTE_DELETED',
      module: 'attributes',
      entityType: 'Attribute',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return { id };
  }

  async addValue(actor: AuthUser, attributeId: string, dto: CreateAttributeValueDto) {
    const attribute = await this.findOne(actor, attributeId);
    const slug = await uniqueSlug(dto.slug || dto.value, async (s) => {
      const row = await this.prisma.attributeValue.findFirst({
        where: { attributeId, slug: slugify(s) },
      });
      return Boolean(row);
    });
    const row = await this.prisma.attributeValue.create({
      data: {
        tenantId: actor.tenantId,
        attributeId: attribute.id,
        value: dto.value.trim(),
        slug,
        colorHex: dto.colorHex,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
    await this.audit.record({
      action: 'ATTRIBUTE_VALUE_CREATED',
      module: 'attributes',
      entityType: 'AttributeValue',
      entityId: row.id,
      tenantId: actor.tenantId,
      newValues: { attributeId, value: row.value },
    });
    return row;
  }

  async updateValue(actor: AuthUser, attributeId: string, valueId: string, dto: UpdateAttributeValueDto) {
    const value = await this.prisma.attributeValue.findFirst({
      where: { id: valueId, attributeId, tenantId: actor.tenantId },
    });
    if (!value) notFound('Attribute value not found');
    const slug = dto.slug || dto.value
      ? await uniqueSlug(dto.slug || dto.value || value.value, async (s) => {
          const row = await this.prisma.attributeValue.findFirst({
            where: { attributeId, slug: slugify(s), id: { not: valueId } },
          });
          return Boolean(row);
        })
      : value.slug;
    return this.prisma.attributeValue.update({
      where: { id: valueId },
      data: {
        value: dto.value?.trim(),
        slug,
        colorHex: dto.colorHex,
        sortOrder: dto.sortOrder,
      },
    });
  }

  async removeValue(actor: AuthUser, attributeId: string, valueId: string) {
    const value = await this.prisma.attributeValue.findFirst({
      where: { id: valueId, attributeId, tenantId: actor.tenantId },
    });
    if (!value) notFound('Attribute value not found');
    const used = await this.prisma.variantAttribute.count({ where: { attributeValueId: valueId } });
    if (used) invalid('Value is used on variants and cannot be deleted');
    await this.prisma.attributeValue.delete({ where: { id: valueId } });
    return { id: valueId };
  }
}

import { Injectable } from '@nestjs/common';
import { Prisma, ProductStatus, ProductType, StockMovementType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { InventoryService } from '../inventory/inventory.service';
import { EntitlementsService } from '../billing/entitlements.service';
import { AuthUser } from '../auth/auth.types';
import {
  CreateProductDto,
  QueryProductsDto,
  UpdateProductDto,
  VariantInputDto,
} from './dto/product.dto';
import { invalid, notFound } from '../common/http/errors';
import { generateCode, slugify, uniqueSlug } from '../common/utils/slug';

const PRODUCT_INCLUDE = {
  brand: { select: { id: true, name: true } },
  category: { select: { id: true, name: true } },
  variants: {
    where: { deletedAt: null },
    include: {
      attributes: {
        include: {
          attribute: { select: { id: true, name: true, code: true } },
          attributeValue: { select: { id: true, value: true, slug: true } },
        },
      },
      stocks: {
        include: { warehouse: { select: { id: true, code: true, name: true } } },
      },
    },
    orderBy: { createdAt: 'asc' as const },
  },
  attributes: {
    include: {
      attribute: { select: { id: true, name: true, code: true, dataType: true } },
      attributeValue: { select: { id: true, value: true } },
    },
  },
} satisfies Prisma.ProductInclude;

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly inventory: InventoryService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async list(actor: AuthUser, query: QueryProductsDto) {
    const where: Prisma.ProductWhereInput = { tenantId: actor.tenantId, deletedAt: null };
    if (query.search) {
      where.OR = [
        { name: { contains: query.search } },
        { productCode: { contains: query.search } },
        { sku: { contains: query.search } },
        { slug: { contains: query.search } },
        { variants: { some: { sku: { contains: query.search }, deletedAt: null } } },
      ];
    }
    if (query.status) where.status = query.status;
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.brandId) where.brandId = query.brandId;
    if (query.productType) where.productType = query.productType;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        include: {
          brand: { select: { id: true, name: true } },
          category: { select: { id: true, name: true } },
          variants: {
            where: { deletedAt: null },
            select: {
              id: true,
              sku: true,
              price: true,
              salePrice: true,
              isDefault: true,
              stocks: { select: { quantity: true, reserved: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.product.count({ where }),
    ]);
    const thumbs =
      (await this.prisma.mediaAsset.findMany({
        where: {
          tenantId: actor.tenantId,
          ownerType: 'PRODUCT',
          ownerId: { in: items.map((row) => row.id) },
          kind: 'IMAGE',
        },
        orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
        select: { ownerId: true, url: true, isPrimary: true },
      })) ?? [];
    const imageByProduct = new Map<string, string>();
    for (const thumb of thumbs) {
      if (!imageByProduct.has(thumb.ownerId)) imageByProduct.set(thumb.ownerId, thumb.url);
    }
    return {
      items: items.map((row) => ({
        ...this.serializeList(row),
        imageUrl: imageByProduct.get(row.id) ?? null,
      })),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async findOne(actor: AuthUser, id: string) {
    const row = await this.prisma.product.findFirst({
      where: { id, tenantId: actor.tenantId, deletedAt: null },
      include: PRODUCT_INCLUDE,
    });
    if (!row) notFound('Product not found');
    const media = await this.prisma.mediaAsset.findMany({
      where: { tenantId: actor.tenantId, ownerType: 'PRODUCT', ownerId: id },
      orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
    });
    return { ...this.serialize(row), media };
  }

  async create(actor: AuthUser, dto: CreateProductDto) {
    if (!actor.isPlatformTenant) await this.entitlements.assertLimit(actor.tenantId, 'products');
    await this.assertRefs(actor.tenantId, dto.categoryId, dto.brandId);
    const productType = dto.productType ?? ProductType.SIMPLE;
    const productCode = await this.uniqueProductCode(actor.tenantId, dto.productCode);
    const slug = await uniqueSlug(dto.slug || dto.name, (s) => this.slugTaken(actor.tenantId, s));
    const sku = dto.sku?.trim() || (productType === ProductType.SIMPLE ? productCode : null);

    const created = await this.prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          tenantId: actor.tenantId,
          productCode,
          sku,
          name: dto.name.trim(),
          slug,
          shortDescription: dto.shortDescription,
          description: dto.description,
          brandId: dto.brandId,
          categoryId: dto.categoryId,
          status: dto.status ?? ProductStatus.DRAFT,
          productType,
          taxClass: dto.taxClass,
          weight: dto.weight,
          length: dto.length,
          width: dto.width,
          height: dto.height,
          isFeatured: dto.isFeatured ?? false,
          isNewArrival: dto.isNewArrival ?? false,
          isSpecialProduct: dto.isSpecialProduct ?? false,
          isHotSale: dto.isHotSale ?? false,
          seoTitle: dto.seoTitle,
          seoDescription: dto.seoDescription,
          metadata: dto.metadata as Prisma.InputJsonValue | undefined,
        },
      });

      if (dto.attributes?.length) {
        await this.writeProductAttributes(tx, actor.tenantId, product.id, dto.attributes);
      }

      if (productType === ProductType.SIMPLE) {
        if (!sku) invalid('SKU is required for a simple product');
        await this.assertSkuFree(tx, actor.tenantId, sku);
        const variant = await tx.productVariant.create({
          data: {
            tenantId: actor.tenantId,
            productId: product.id,
            sku,
            barcode: dto.barcode,
            price: dto.price ?? 0,
            salePrice: dto.salePrice,
            costPrice: dto.costPrice,
            weight: dto.weight,
            isDefault: true,
          },
        });
        if (dto.initialStock && dto.initialStock > 0) {
          const warehouse = dto.warehouseId
            ? await tx.warehouse.findFirst({
                where: { id: dto.warehouseId, tenantId: actor.tenantId, deletedAt: null },
              })
            : await this.inventory.ensureDefaultWarehouse(tx, actor.tenantId);
          if (!warehouse) notFound('Warehouse not found');
          await this.inventory.applyMovement(tx, {
            tenantId: actor.tenantId,
            warehouseId: warehouse.id,
            variantId: variant.id,
            type: StockMovementType.PURCHASE,
            quantity: dto.initialStock,
            note: 'Initial stock on product create',
            referenceType: 'PRODUCT',
            referenceId: product.id,
            createdBy: actor.userId,
          });
        }
      } else if (dto.variants?.length) {
        for (const [index, variant] of dto.variants.entries()) {
          await this.createVariantRow(tx, actor.tenantId, product.id, variant, index === 0);
        }
      }

      return product.id;
    });

    await this.audit.record({
      action: 'PRODUCT_CREATED',
      module: 'products',
      entityType: 'Product',
      entityId: created,
      tenantId: actor.tenantId,
      newValues: { name: dto.name, productCode },
    });
    return this.findOne(actor, created);
  }

  async update(actor: AuthUser, id: string, dto: UpdateProductDto) {
    const current = await this.findOne(actor, id);
    await this.assertRefs(
      actor.tenantId,
      dto.categoryId === null ? undefined : dto.categoryId,
      dto.brandId === null ? undefined : dto.brandId,
    );
    let slug = current.slug;
    if (dto.slug || dto.name) {
      slug = await uniqueSlug(dto.slug || dto.name || current.name, (s) =>
        this.slugTaken(actor.tenantId, s, id),
      );
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id },
        data: {
          name: dto.name?.trim(),
          slug,
          sku: dto.sku,
          shortDescription: dto.shortDescription,
          description: dto.description,
          brandId: dto.brandId === undefined ? undefined : dto.brandId,
          categoryId: dto.categoryId === undefined ? undefined : dto.categoryId,
          status: dto.status,
          taxClass: dto.taxClass,
          weight: dto.weight,
          length: dto.length,
          width: dto.width,
          height: dto.height,
          isFeatured: dto.isFeatured,
          isNewArrival: dto.isNewArrival,
          isSpecialProduct: dto.isSpecialProduct,
          isHotSale: dto.isHotSale,
          seoTitle: dto.seoTitle,
          seoDescription: dto.seoDescription,
          metadata: dto.metadata as Prisma.InputJsonValue | undefined,
        },
      });
      if (current.productType === ProductType.SIMPLE) {
        const variant = await tx.productVariant.findFirst({
          where: { productId: id, tenantId: actor.tenantId, deletedAt: null, isDefault: true },
        });
        if (variant) {
          if (dto.sku) await this.assertSkuFree(tx, actor.tenantId, dto.sku, variant.id);
          await tx.productVariant.update({
            where: { id: variant.id },
            data: {
              sku: dto.sku,
              barcode: dto.barcode,
              price: dto.price,
              salePrice: dto.salePrice,
              costPrice: dto.costPrice,
              weight: dto.weight,
            },
          });
        }
      }
      if (dto.attributes) {
        await tx.productAttribute.deleteMany({ where: { productId: id, tenantId: actor.tenantId } });
        await this.writeProductAttributes(tx, actor.tenantId, id, dto.attributes);
      }
    });
    await this.audit.record({
      action: 'PRODUCT_UPDATED',
      module: 'products',
      entityType: 'Product',
      entityId: id,
      tenantId: actor.tenantId,
      newValues: dto as object,
    });
    return this.findOne(actor, id);
  }

  async setStatus(actor: AuthUser, id: string, status: ProductStatus, action: string) {
    await this.findOne(actor, id);
    await this.prisma.product.update({ where: { id }, data: { status } });
    await this.audit.record({
      action,
      module: 'products',
      entityType: 'Product',
      entityId: id,
      tenantId: actor.tenantId,
      newValues: { status },
    });
    return this.findOne(actor, id);
  }

  async duplicate(actor: AuthUser, id: string) {
    const source = await this.prisma.product.findFirst({
      where: { id, tenantId: actor.tenantId, deletedAt: null },
      include: {
        variants: { where: { deletedAt: null }, include: { attributes: true } },
        attributes: true,
      },
    });
    if (!source) notFound('Product not found');
    const copy: CreateProductDto = {
      name: `${source.name} copy`,
      productType: source.productType,
      shortDescription: source.shortDescription ?? undefined,
      description: source.description ?? undefined,
      brandId: source.brandId ?? undefined,
      categoryId: source.categoryId ?? undefined,
      status: ProductStatus.DRAFT,
      taxClass: source.taxClass ?? undefined,
      weight: source.weight ? Number(source.weight) : undefined,
      length: source.length ? Number(source.length) : undefined,
      width: source.width ? Number(source.width) : undefined,
      height: source.height ? Number(source.height) : undefined,
      isFeatured: source.isFeatured,
      isNewArrival: source.isNewArrival,
      isSpecialProduct: source.isSpecialProduct,
      isHotSale: source.isHotSale,
      seoTitle: source.seoTitle ?? undefined,
      seoDescription: source.seoDescription ?? undefined,
      attributes: source.attributes.map((a) => ({
        attributeId: a.attributeId,
        attributeValueId: a.attributeValueId ?? undefined,
        textValue: a.textValue ?? undefined,
      })),
      variants:
        source.productType === ProductType.VARIABLE
          ? source.variants.map((v, i) => ({
              sku: `${v.sku}-COPY${i + 1}`,
              barcode: undefined,
              price: Number(v.price),
              salePrice: v.salePrice ? Number(v.salePrice) : undefined,
              costPrice: v.costPrice ? Number(v.costPrice) : undefined,
              weight: v.weight ? Number(v.weight) : undefined,
              isDefault: v.isDefault,
              attributeValueIds: v.attributes.map((a) => a.attributeValueId),
            }))
          : undefined,
      sku: source.productType === ProductType.SIMPLE ? `${source.sku ?? source.productCode}-COPY` : undefined,
      price:
        source.productType === ProductType.SIMPLE && source.variants[0]
          ? Number(source.variants[0].price)
          : undefined,
    };
    return this.create(actor, copy);
  }

  async remove(actor: AuthUser, id: string) {
    await this.findOne(actor, id);
    await this.prisma.$transaction(async (tx) => {
      await tx.productVariant.updateMany({
        where: { productId: id, tenantId: actor.tenantId },
        data: { deletedAt: new Date(), status: 'INACTIVE' },
      });
      await tx.product.update({
        where: { id },
        data: { deletedAt: new Date(), status: ProductStatus.ARCHIVED },
      });
    });
    await this.audit.record({
      action: 'PRODUCT_DELETED',
      module: 'products',
      entityType: 'Product',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return { id };
  }

  async upsertVariant(actor: AuthUser, productId: string, dto: VariantInputDto) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, tenantId: actor.tenantId, deletedAt: null },
    });
    if (!product) notFound('Product not found');
    if (product.productType !== ProductType.VARIABLE) invalid('Variants can only be added to variable products');
    const id = await this.prisma.$transaction(async (tx) => {
      if (dto.id) {
        const existing = await tx.productVariant.findFirst({
          where: { id: dto.id, productId, tenantId: actor.tenantId, deletedAt: null },
        });
        if (!existing) notFound('Variant not found');
        await this.assertSkuFree(tx, actor.tenantId, dto.sku, dto.id);
        await tx.productVariant.update({
          where: { id: dto.id },
          data: {
            sku: dto.sku.trim(),
            barcode: dto.barcode,
            price: dto.price,
            salePrice: dto.salePrice,
            costPrice: dto.costPrice,
            weight: dto.weight,
            status: dto.status,
            isDefault: dto.isDefault,
          },
        });
        if (dto.attributeValueIds) {
          await tx.variantAttribute.deleteMany({ where: { variantId: dto.id, tenantId: actor.tenantId } });
          await this.writeVariantAttributes(tx, actor.tenantId, dto.id, dto.attributeValueIds);
        }
        if (dto.isDefault) {
          await tx.productVariant.updateMany({
            where: { productId, tenantId: actor.tenantId, id: { not: dto.id } },
            data: { isDefault: false },
          });
        }
        return dto.id;
      }
      const created = await this.createVariantRow(tx, actor.tenantId, productId, dto, Boolean(dto.isDefault));
      return created.id;
    });
    await this.audit.record({
      action: dto.id ? 'VARIANT_UPDATED' : 'VARIANT_CREATED',
      module: 'products',
      entityType: 'ProductVariant',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return this.findOne(actor, productId);
  }

  async removeVariant(actor: AuthUser, productId: string, variantId: string) {
    const variant = await this.prisma.productVariant.findFirst({
      where: { id: variantId, productId, tenantId: actor.tenantId, deletedAt: null },
    });
    if (!variant) notFound('Variant not found');
    const qty = await this.prisma.stock.aggregate({
      where: { variantId, tenantId: actor.tenantId },
      _sum: { quantity: true },
    });
    if ((qty._sum.quantity ?? 0) > 0) invalid('Variant still has stock and cannot be deleted');
    await this.prisma.productVariant.update({
      where: { id: variantId },
      data: { deletedAt: new Date(), status: 'INACTIVE' },
    });
    return this.findOne(actor, productId);
  }

  async exportAll(actor: AuthUser) {
    const items = await this.prisma.product.findMany({
      where: { tenantId: actor.tenantId, deletedAt: null },
      include: {
        variants: { where: { deletedAt: null } },
        category: { select: { name: true } },
        brand: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return items.map((p) => ({
      productCode: p.productCode,
      sku: p.sku,
      name: p.name,
      slug: p.slug,
      status: p.status,
      productType: p.productType,
      category: p.category?.name ?? null,
      brand: p.brand?.name ?? null,
      variants: p.variants.map((v) => ({
        sku: v.sku,
        barcode: v.barcode,
        price: v.price.toString(),
        salePrice: v.salePrice?.toString() ?? null,
      })),
    }));
  }

  private async createVariantRow(
    tx: Prisma.TransactionClient,
    tenantId: string,
    productId: string,
    dto: VariantInputDto,
    makeDefault: boolean,
  ) {
    await this.assertSkuFree(tx, tenantId, dto.sku);
    if (makeDefault) {
      await tx.productVariant.updateMany({
        where: { productId, tenantId },
        data: { isDefault: false },
      });
    }
    const variant = await tx.productVariant.create({
      data: {
        tenantId,
        productId,
        sku: dto.sku.trim(),
        barcode: dto.barcode,
        price: dto.price,
        salePrice: dto.salePrice,
        costPrice: dto.costPrice,
        weight: dto.weight,
        status: dto.status ?? 'ACTIVE',
        isDefault: makeDefault || Boolean(dto.isDefault),
      },
    });
    if (dto.attributeValueIds?.length) {
      await this.writeVariantAttributes(tx, tenantId, variant.id, dto.attributeValueIds);
    }
    return variant;
  }

  private async writeProductAttributes(
    tx: Prisma.TransactionClient,
    tenantId: string,
    productId: string,
    attrs: { attributeId: string; attributeValueId?: string; textValue?: string }[],
  ) {
    for (const attr of attrs) {
      const attribute = await tx.attribute.findFirst({
        where: { id: attr.attributeId, tenantId, deletedAt: null },
      });
      if (!attribute) invalid('Attribute not found');
      if (attr.attributeValueId) {
        const value = await tx.attributeValue.findFirst({
          where: { id: attr.attributeValueId, attributeId: attr.attributeId, tenantId },
        });
        if (!value) invalid('Attribute value not found');
      }
      await tx.productAttribute.create({
        data: {
          tenantId,
          productId,
          attributeId: attr.attributeId,
          attributeValueId: attr.attributeValueId,
          textValue: attr.textValue,
        },
      });
    }
  }

  private async writeVariantAttributes(
    tx: Prisma.TransactionClient,
    tenantId: string,
    variantId: string,
    valueIds: string[],
  ) {
    const values = await tx.attributeValue.findMany({
      where: { id: { in: valueIds }, tenantId },
      include: { attribute: true },
    });
    if (values.length !== valueIds.length) invalid('One or more attribute values are invalid');
    for (const value of values) {
      if (!value.attribute.isVariant) invalid(`${value.attribute.name} is not a variant attribute`);
      await tx.variantAttribute.create({
        data: {
          tenantId,
          variantId,
          attributeId: value.attributeId,
          attributeValueId: value.id,
        },
      });
    }
  }

  private async assertRefs(tenantId: string, categoryId?: string, brandId?: string) {
    if (categoryId) {
      const category = await this.prisma.category.findFirst({
        where: { id: categoryId, tenantId, deletedAt: null },
      });
      if (!category) notFound('Category not found');
    }
    if (brandId) {
      const brand = await this.prisma.brand.findFirst({
        where: { id: brandId, tenantId, deletedAt: null },
      });
      if (!brand) notFound('Brand not found');
    }
  }

  private async assertSkuFree(
    tx: Prisma.TransactionClient,
    tenantId: string,
    sku: string,
    excludeId?: string,
  ) {
    const row = await tx.productVariant.findFirst({
      where: { tenantId, sku: sku.trim(), deletedAt: null, ...(excludeId ? { id: { not: excludeId } } : {}) },
    });
    if (row) invalid(`SKU ${sku} is already in use`);
  }

  private async uniqueProductCode(tenantId: string, provided?: string): Promise<string> {
    const code = provided?.trim() || generateCode('PRD');
    const exists = await this.prisma.product.findFirst({
      where: { tenantId, productCode: code, deletedAt: null },
    });
    if (exists) {
      if (provided) invalid('Product code already exists');
      return this.uniqueProductCode(tenantId);
    }
    return code;
  }

  private async slugTaken(tenantId: string, slug: string, excludeId?: string) {
    const row = await this.prisma.product.findFirst({
      where: {
        tenantId,
        slug: slugify(slug),
        deletedAt: null,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
    });
    return Boolean(row);
  }

  private serializeList(row: {
    variants: { price: Prisma.Decimal; salePrice: Prisma.Decimal | null; stocks: { quantity: number; reserved: number }[] }[];
    [key: string]: unknown;
  }) {
    const stock = row.variants.reduce(
      (sum, variant) => sum + variant.stocks.reduce((s, st) => s + st.quantity - st.reserved, 0),
      0,
    );
    const price = row.variants.find((v) => v)?.price;
    return {
      ...row,
      price: price ? price.toString() : '0.00',
      stock,
    };
  }

  private serialize(row: Prisma.ProductGetPayload<{ include: typeof PRODUCT_INCLUDE }>) {
    return {
      ...row,
      weight: row.weight?.toString() ?? null,
      length: row.length?.toString() ?? null,
      width: row.width?.toString() ?? null,
      height: row.height?.toString() ?? null,
      variants: row.variants.map((v) => ({
        ...v,
        price: v.price.toString(),
        salePrice: v.salePrice?.toString() ?? null,
        costPrice: v.costPrice?.toString() ?? null,
        weight: v.weight?.toString() ?? null,
        stock: v.stocks.reduce((s, st) => s + st.quantity - st.reserved, 0),
      })),
    };
  }
}

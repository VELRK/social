import { Injectable } from '@nestjs/common';
import { Prisma, StockMovementType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EntitlementsService } from '../billing/entitlements.service';
import { AuthUser } from '../auth/auth.types';
import {
  AdjustStockDto,
  CreateWarehouseDto,
  QueryMovementsDto,
  QueryStockDto,
  QueryWarehousesDto,
  TransferStockDto,
  UpdateWarehouseDto,
} from './dto/inventory.dto';
import { invalid, notFound } from '../common/http/errors';

export type MovementInput = {
  tenantId: string;
  warehouseId: string;
  variantId: string;
  type: StockMovementType;
  quantity: number;
  note?: string;
  referenceType?: string;
  referenceId?: string;
  createdBy?: string;
  lowStockThreshold?: number;
  reservedDelta?: number;
};

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async listWarehouses(actor: AuthUser, query: QueryWarehousesDto) {
    const where: Prisma.WarehouseWhereInput = { tenantId: actor.tenantId, deletedAt: null };
    if (query.search) {
      where.OR = [{ name: { contains: query.search } }, { code: { contains: query.search } }];
    }
    if (query.isActive !== undefined) where.isActive = query.isActive;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.warehouse.findMany({
        where,
        orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.warehouse.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async createWarehouse(actor: AuthUser, dto: CreateWarehouseDto) {
    const code = dto.code.trim().toUpperCase();
    const exists = await this.prisma.warehouse.findFirst({
      where: { tenantId: actor.tenantId, code, deletedAt: null },
    });
    if (exists) invalid('Warehouse code already exists');
    const existingCount = await this.prisma.warehouse.count({
      where: { tenantId: actor.tenantId, deletedAt: null },
    });
    if (existingCount >= 1) {
      await this.entitlements.requireFeature(actor.tenantId, 'multi_warehouse_enabled');
    }
    const row = await this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.warehouse.updateMany({
          where: { tenantId: actor.tenantId, deletedAt: null },
          data: { isDefault: false },
        });
      }
      const count = await tx.warehouse.count({ where: { tenantId: actor.tenantId, deletedAt: null } });
      return tx.warehouse.create({
        data: {
          tenantId: actor.tenantId,
          code,
          name: dto.name.trim(),
          address: dto.address,
          isDefault: dto.isDefault ?? count === 0,
        },
      });
    });
    await this.audit.record({
      action: 'WAREHOUSE_CREATED',
      module: 'inventory',
      entityType: 'Warehouse',
      entityId: row.id,
      tenantId: actor.tenantId,
      newValues: { code, name: row.name },
    });
    return row;
  }

  async updateWarehouse(actor: AuthUser, id: string, dto: UpdateWarehouseDto) {
    const current = await this.prisma.warehouse.findFirst({
      where: { id, tenantId: actor.tenantId, deletedAt: null },
    });
    if (!current) notFound('Warehouse not found');
    const row = await this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.warehouse.updateMany({
          where: { tenantId: actor.tenantId, deletedAt: null, id: { not: id } },
          data: { isDefault: false },
        });
      }
      return tx.warehouse.update({
        where: { id },
        data: {
          name: dto.name?.trim(),
          address: dto.address,
          isDefault: dto.isDefault,
          isActive: dto.isActive,
        },
      });
    });
    await this.audit.record({
      action: 'WAREHOUSE_UPDATED',
      module: 'inventory',
      entityType: 'Warehouse',
      entityId: id,
      tenantId: actor.tenantId,
      oldValues: current,
      newValues: dto as object,
    });
    return row;
  }

  async removeWarehouse(actor: AuthUser, id: string) {
    const current = await this.prisma.warehouse.findFirst({
      where: { id, tenantId: actor.tenantId, deletedAt: null },
    });
    if (!current) notFound('Warehouse not found');
    const stock = await this.prisma.stock.aggregate({
      where: { warehouseId: id, tenantId: actor.tenantId },
      _sum: { quantity: true },
    });
    if ((stock._sum.quantity ?? 0) > 0) invalid('Warehouse still holds stock');
    await this.prisma.warehouse.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false, isDefault: false },
    });
    await this.audit.record({
      action: 'WAREHOUSE_DELETED',
      module: 'inventory',
      entityType: 'Warehouse',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return { id };
  }

  async listStock(actor: AuthUser, query: QueryStockDto) {
    const where: Prisma.StockWhereInput = { tenantId: actor.tenantId };
    if (query.warehouseId) where.warehouseId = query.warehouseId;
    if (query.variantId) where.variantId = query.variantId;
    // Low-stock is evaluated after load: available (on-hand − reserved) vs threshold.
    const searchWhere: Prisma.StockWhereInput = query.search
      ? {
          OR: [
            { variant: { sku: { contains: query.search } } },
            { variant: { product: { name: { contains: query.search } } } },
            { variant: { barcode: { contains: query.search } } },
          ],
        }
      : {};
    const merged: Prisma.StockWhereInput = { ...where, ...searchWhere };
    const include = {
      warehouse: { select: { id: true, code: true, name: true } },
      variant: {
        select: {
          id: true,
          sku: true,
          barcode: true,
          product: { select: { id: true, name: true, productCode: true } },
        },
      },
    } as const;

    if (query.lowStock) {
      const all = await this.prisma.stock.findMany({
        where: merged,
        include,
        orderBy: { updatedAt: 'desc' },
      });
      const filtered = all.filter((row) => this.isLowStock(row));
      const start = (query.page - 1) * query.pageSize;
      const items = filtered.slice(start, start + query.pageSize);
      return {
        items: items.map((row) => this.serializeStock(row)),
        total: filtered.length,
        page: query.page,
        pageSize: query.pageSize,
      };
    }

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.stock.findMany({
        where: merged,
        include,
        orderBy: { updatedAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.stock.count({ where: merged }),
    ]);
    return {
      items: rows.map((row) => this.serializeStock(row)),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async summary(actor: AuthUser) {
    const rows = await this.prisma.stock.findMany({
      where: { tenantId: actor.tenantId },
      select: { quantity: true, reserved: true, lowStockThreshold: true },
    });
    const onHand = rows.reduce((sum, row) => sum + row.quantity, 0);
    const reserved = rows.reduce((sum, row) => sum + row.reserved, 0);
    const available = onHand - reserved;
    const lowStock = rows.filter((row) => this.isLowStock(row)).length;
    return {
      skuLocations: rows.length,
      onHand,
      reserved,
      available,
      lowStock,
    };
  }

  async listMovements(actor: AuthUser, query: QueryMovementsDto) {
    const where: Prisma.StockMovementWhereInput = { tenantId: actor.tenantId };
    if (query.warehouseId) where.warehouseId = query.warehouseId;
    if (query.variantId) where.variantId = query.variantId;
    if (query.type) where.type = query.type;
    if (query.search) {
      where.OR = [{ note: { contains: query.search } }, { referenceId: { contains: query.search } }];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.stockMovement.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: {
          warehouse: { select: { id: true, code: true, name: true } },
          variant: {
            select: {
              id: true,
              sku: true,
              product: { select: { id: true, name: true } },
            },
          },
        },
      }),
      this.prisma.stockMovement.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async adjust(actor: AuthUser, dto: AdjustStockDto) {
    if (dto.quantity === 0) invalid('Adjustment quantity cannot be zero');
    const type = dto.type ?? StockMovementType.ADJUSTMENT;
    if (
      type === StockMovementType.SALE ||
      type === StockMovementType.RETURN ||
      type === StockMovementType.CANCELLED_ORDER ||
      type === StockMovementType.TRANSFER_IN ||
      type === StockMovementType.TRANSFER_OUT
    ) {
      invalid('Sales, returns, and transfers cannot be entered as a manual adjustment');
    }
    const result = await this.prisma.$transaction((tx) =>
      this.applyMovement(tx, {
        tenantId: actor.tenantId,
        warehouseId: dto.warehouseId,
        variantId: dto.variantId,
        type,
        quantity: dto.quantity,
        note: dto.note,
        createdBy: actor.userId,
        lowStockThreshold: dto.lowStockThreshold,
      }),
    );
    await this.audit.record({
      action: 'STOCK_ADJUSTED',
      module: 'inventory',
      entityType: 'Stock',
      entityId: result.stock.id,
      tenantId: actor.tenantId,
      newValues: { quantity: result.stock.quantity, type, delta: dto.quantity },
    });
    return result;
  }

  async transfer(actor: AuthUser, dto: TransferStockDto) {
    if (dto.fromWarehouseId === dto.toWarehouseId) invalid('Choose two different warehouses');
    const result = await this.prisma.$transaction(async (tx) => {
      const referenceId = `TR-${Date.now()}`;
      const out = await this.applyMovement(tx, {
        tenantId: actor.tenantId,
        warehouseId: dto.fromWarehouseId,
        variantId: dto.variantId,
        type: StockMovementType.TRANSFER_OUT,
        quantity: -dto.quantity,
        note: dto.note,
        referenceType: 'TRANSFER',
        referenceId,
        createdBy: actor.userId,
      });
      const inn = await this.applyMovement(tx, {
        tenantId: actor.tenantId,
        warehouseId: dto.toWarehouseId,
        variantId: dto.variantId,
        type: StockMovementType.TRANSFER_IN,
        quantity: dto.quantity,
        note: dto.note,
        referenceType: 'TRANSFER',
        referenceId,
        createdBy: actor.userId,
      });
      return { out, inn, referenceId };
    });
    await this.audit.record({
      action: 'STOCK_TRANSFERRED',
      module: 'inventory',
      entityType: 'StockMovement',
      entityId: result.referenceId,
      tenantId: actor.tenantId,
      newValues: dto as object,
    });
    return result;
  }

  async applyMovement(tx: Prisma.TransactionClient, input: MovementInput) {
    if (input.quantity === 0) invalid('Movement quantity cannot be zero');
    const stock = await this.ensureStockRow(tx, input);
    const next = stock.quantity + input.quantity;
    if (next < 0) invalid('Insufficient stock for this movement');

    const nextReserved =
      input.reservedDelta !== undefined
        ? Math.max(0, stock.reserved + input.reservedDelta)
        : stock.reserved;
    if (nextReserved > next) invalid('Reserved quantity cannot exceed on-hand stock');

    const updated = await tx.stock.updateMany({
      where: {
        id: stock.id,
        tenantId: input.tenantId,
        quantity: stock.quantity,
        reserved: stock.reserved,
      },
      data: { quantity: next, reserved: nextReserved },
    });
    if (updated.count !== 1) invalid('Stock changed concurrently; retry the movement');

    const movement = await tx.stockMovement.create({
      data: {
        tenantId: input.tenantId,
        warehouseId: input.warehouseId,
        variantId: input.variantId,
        type: input.type,
        quantity: input.quantity,
        quantityBefore: stock.quantity,
        quantityAfter: next,
        referenceType: input.referenceType,
        referenceId: input.referenceId,
        note: input.note,
        createdBy: input.createdBy,
      },
    });

    const fresh = await tx.stock.findFirstOrThrow({
      where: { id: stock.id, tenantId: input.tenantId },
    });
    return { stock: fresh, movement };
  }

  async reserveForOrder(
    tx: Prisma.TransactionClient,
    input: {
      tenantId: string;
      warehouseId: string;
      variantId: string;
      quantity: number;
      orderId: string;
      createdBy?: string;
    },
  ) {
    if (input.quantity <= 0) invalid('Reserve quantity must be positive');
    const stock = await this.ensureStockRow(tx, {
      tenantId: input.tenantId,
      warehouseId: input.warehouseId,
      variantId: input.variantId,
      type: StockMovementType.SALE,
      quantity: 1,
    });
    const available = stock.quantity - stock.reserved;
    if (available < input.quantity) invalid('Insufficient stock for this sale');
    const updated = await tx.stock.updateMany({
      where: {
        id: stock.id,
        tenantId: input.tenantId,
        quantity: stock.quantity,
        reserved: stock.reserved,
      },
      data: { reserved: stock.reserved + input.quantity },
    });
    if (updated.count !== 1) invalid('Stock changed concurrently; retry the order');
  }

  async commitOrderSale(
    tx: Prisma.TransactionClient,
    input: {
      tenantId: string;
      warehouseId: string;
      variantId: string;
      quantity: number;
      orderId: string;
      orderNumber: string;
      createdBy?: string;
    },
  ) {
    const already = await tx.stockMovement.findFirst({
      where: {
        tenantId: input.tenantId,
        referenceType: 'ORDER',
        referenceId: input.orderId,
        variantId: input.variantId,
        type: StockMovementType.SALE,
      },
    });
    if (already) return;
    await this.applyMovement(tx, {
      tenantId: input.tenantId,
      warehouseId: input.warehouseId,
      variantId: input.variantId,
      type: StockMovementType.SALE,
      quantity: -input.quantity,
      reservedDelta: -input.quantity,
      note: `Sale ${input.orderNumber}`,
      referenceType: 'ORDER',
      referenceId: input.orderId,
      createdBy: input.createdBy,
    });
  }

  async reverseOrderStock(
    tx: Prisma.TransactionClient,
    input: {
      tenantId: string;
      warehouseId: string;
      variantId: string;
      quantity: number;
      orderId: string;
      orderNumber: string;
      type: typeof StockMovementType.CANCELLED_ORDER | typeof StockMovementType.RETURN;
      createdBy?: string;
    },
  ) {
    const already = await tx.stockMovement.findFirst({
      where: {
        tenantId: input.tenantId,
        referenceType: 'ORDER',
        referenceId: input.orderId,
        variantId: input.variantId,
        type: input.type,
      },
    });
    if (already) return;

    const sale = await tx.stockMovement.findFirst({
      where: {
        tenantId: input.tenantId,
        referenceType: 'ORDER',
        referenceId: input.orderId,
        variantId: input.variantId,
        type: StockMovementType.SALE,
      },
    });

    if (!sale) {
      const stock = await this.ensureStockRow(tx, {
        tenantId: input.tenantId,
        warehouseId: input.warehouseId,
        variantId: input.variantId,
        type: input.type,
        quantity: 1,
      });
      const nextReserved = Math.max(0, stock.reserved - input.quantity);
      const updated = await tx.stock.updateMany({
        where: {
          id: stock.id,
          tenantId: input.tenantId,
          reserved: stock.reserved,
        },
        data: { reserved: nextReserved },
      });
      if (updated.count !== 1) invalid('Stock changed concurrently; retry the movement');
      return;
    }

    await this.applyMovement(tx, {
      tenantId: input.tenantId,
      warehouseId: input.warehouseId,
      variantId: input.variantId,
      type: input.type,
      quantity: input.quantity,
      note: `${input.type === StockMovementType.RETURN ? 'Return' : 'Cancel'} ${input.orderNumber}`,
      referenceType: 'ORDER',
      referenceId: input.orderId,
      createdBy: input.createdBy,
    });
  }

  private isLowStock(row: { quantity: number; reserved: number; lowStockThreshold: number }) {
    return row.quantity - row.reserved <= row.lowStockThreshold;
  }

  private serializeStock<T extends { quantity: number; reserved: number; lowStockThreshold: number }>(row: T) {
    return {
      ...row,
      available: row.quantity - row.reserved,
      isLow: this.isLowStock(row),
    };
  }

  private async ensureStockRow(tx: Prisma.TransactionClient, input: MovementInput) {
    const warehouse = await tx.warehouse.findFirst({
      where: { id: input.warehouseId, tenantId: input.tenantId, deletedAt: null, isActive: true },
    });
    if (!warehouse) notFound('Warehouse not found');
    const variant = await tx.productVariant.findFirst({
      where: { id: input.variantId, tenantId: input.tenantId, deletedAt: null },
    });
    if (!variant) notFound('Variant not found');

    let stock = await tx.stock.findFirst({
      where: {
        warehouseId: input.warehouseId,
        variantId: input.variantId,
        tenantId: input.tenantId,
      },
    });
    if (!stock) {
      stock = await tx.stock.create({
        data: {
          tenantId: input.tenantId,
          warehouseId: input.warehouseId,
          variantId: input.variantId,
          quantity: 0,
          reserved: 0,
          lowStockThreshold: input.lowStockThreshold ?? 5,
        },
      });
    } else if (input.lowStockThreshold !== undefined) {
      stock = await tx.stock.update({
        where: { id: stock.id },
        data: { lowStockThreshold: input.lowStockThreshold },
      });
    }
    return stock;
  }

  async ensureDefaultWarehouse(tx: Prisma.TransactionClient, tenantId: string) {
    const existing = await tx.warehouse.findFirst({
      where: { tenantId, deletedAt: null, isDefault: true },
    });
    if (existing) return existing;
    return tx.warehouse.create({
      data: {
        tenantId,
        code: 'MAIN',
        name: 'Main warehouse',
        isDefault: true,
        isActive: true,
      },
    });
  }
}

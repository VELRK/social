import { InventoryService } from './inventory.service';
import { StockMovementType } from '@prisma/client';

describe('InventoryService', () => {
  const warehouseFindFirst = jest.fn();
  const variantFindFirst = jest.fn();
  const stockFindFirst = jest.fn();
  const stockCreate = jest.fn();
  const stockUpdateMany = jest.fn();
  const stockFindFirstOrThrow = jest.fn();
  const movementCreate = jest.fn();
  const movementFindFirst = jest.fn();

  const tx = {
    warehouse: { findFirst: warehouseFindFirst },
    productVariant: { findFirst: variantFindFirst },
    stock: {
      findFirst: stockFindFirst,
      create: stockCreate,
      updateMany: stockUpdateMany,
      findFirstOrThrow: stockFindFirstOrThrow,
    },
    stockMovement: { create: movementCreate, findFirst: movementFindFirst },
  };

  const prisma = {
    $transaction: jest.fn(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
    warehouse: { findFirst: jest.fn(), findMany: jest.fn(), count: jest.fn() },
    stock: { findMany: jest.fn(), count: jest.fn() },
    stockMovement: { findMany: jest.fn(), count: jest.fn() },
  };

  const entitlements = { requireFeature: jest.fn() };

  const service = new InventoryService(
    prisma as never,
    { record: jest.fn() } as never,
    entitlements as never,
  );

  const actor = {
    userId: 'u1',
    tenantId: 'tenant-a',
    email: 'a@a.a',
    isPlatformUser: false,
    isPlatformTenant: false,
    permissions: ['inventory.create'],
    roleCodes: ['STAFF'],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    entitlements.requireFeature.mockReset();
    warehouseFindFirst.mockResolvedValue({ id: 'wh-1', tenantId: 'tenant-a' });
    variantFindFirst.mockResolvedValue({ id: 'var-1', tenantId: 'tenant-a' });
  });

  it('writes a stock movement in the same transaction as the quantity change', async () => {
    stockFindFirst.mockResolvedValue({
      id: 'st-1',
      tenantId: 'tenant-a',
      quantity: 10,
      reserved: 0,
      lowStockThreshold: 5,
    });
    stockUpdateMany.mockResolvedValue({ count: 1 });
    movementCreate.mockResolvedValue({ id: 'mv-1' });
    stockFindFirstOrThrow.mockResolvedValue({ id: 'st-1', quantity: 7 });

    await service.applyMovement(tx as never, {
      tenantId: 'tenant-a',
      warehouseId: 'wh-1',
      variantId: 'var-1',
      type: StockMovementType.ADJUSTMENT,
      quantity: -3,
    });

    expect(stockUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'st-1',
          tenantId: 'tenant-a',
          quantity: 10,
          reserved: 0,
        }),
        data: { quantity: 7, reserved: 0 },
      }),
    );
    expect(movementCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenantId: 'tenant-a',
          quantity: -3,
          quantityBefore: 10,
          quantityAfter: 7,
          type: StockMovementType.ADJUSTMENT,
        }),
      }),
    );
  });

  it('rejects an oversell instead of writing a negative balance', async () => {
    stockFindFirst.mockResolvedValue({
      id: 'st-1',
      tenantId: 'tenant-a',
      quantity: 2,
      reserved: 0,
      lowStockThreshold: 5,
    });
    await expect(
      service.applyMovement(tx as never, {
        tenantId: 'tenant-a',
        warehouseId: 'wh-1',
        variantId: 'var-1',
        type: StockMovementType.SALE,
        quantity: -5,
      }),
    ).rejects.toThrow('Insufficient stock for this movement');
    expect(stockUpdateMany).not.toHaveBeenCalled();
    expect(movementCreate).not.toHaveBeenCalled();
  });

  it('loads warehouse and variant only inside the actor tenant', async () => {
    warehouseFindFirst.mockResolvedValue(null);
    await expect(
      service.applyMovement(tx as never, {
        tenantId: 'tenant-a',
        warehouseId: 'wh-other',
        variantId: 'var-1',
        type: StockMovementType.PURCHASE,
        quantity: 1,
      }),
    ).rejects.toThrow('Warehouse not found');
    expect(warehouseFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'wh-other', tenantId: 'tenant-a' }),
      }),
    );
  });

  it('does not require a plan flag for the first warehouse', async () => {
    prisma.warehouse.findFirst.mockResolvedValue(null);
    prisma.warehouse.count.mockResolvedValue(0);
    prisma.$transaction.mockImplementationOnce(async (fn: (client: unknown) => Promise<unknown>) =>
      fn({
        warehouse: {
          updateMany: jest.fn(),
          count: jest.fn().mockResolvedValue(0),
          create: jest.fn().mockResolvedValue({ id: 'wh-1', name: 'Main', code: 'MAIN' }),
        },
      }),
    );
    await service.createWarehouse(actor, { code: 'MAIN', name: 'Main' });
    expect(entitlements.requireFeature).not.toHaveBeenCalled();
  });

  it('requires multi_warehouse_enabled before creating a second warehouse', async () => {
    prisma.warehouse.findFirst.mockResolvedValue(null);
    prisma.warehouse.count.mockResolvedValue(1);
    entitlements.requireFeature.mockRejectedValue(
      new Error('Feature is not enabled on this plan: multi_warehouse_enabled'),
    );
    await expect(service.createWarehouse(actor, { code: 'EAST', name: 'East' })).rejects.toThrow(
      'multi_warehouse_enabled',
    );
    expect(entitlements.requireFeature).toHaveBeenCalledWith('tenant-a', 'multi_warehouse_enabled');
  });

  it('reserves available stock for an order without changing on-hand', async () => {
    stockFindFirst.mockResolvedValue({
      id: 'st-1',
      tenantId: 'tenant-a',
      quantity: 10,
      reserved: 2,
      lowStockThreshold: 5,
    });
    stockUpdateMany.mockResolvedValue({ count: 1 });
    await service.reserveForOrder(tx as never, {
      tenantId: 'tenant-a',
      warehouseId: 'wh-1',
      variantId: 'var-1',
      quantity: 3,
      orderId: 'ord-1',
    });
    expect(stockUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { reserved: 5 },
      }),
    );
    expect(movementCreate).not.toHaveBeenCalled();
  });

  it('commits a sale by reducing on-hand and reserved together', async () => {
    movementFindFirst.mockResolvedValue(null);
    stockFindFirst.mockResolvedValue({
      id: 'st-1',
      tenantId: 'tenant-a',
      quantity: 10,
      reserved: 3,
      lowStockThreshold: 5,
    });
    stockUpdateMany.mockResolvedValue({ count: 1 });
    movementCreate.mockResolvedValue({ id: 'mv-1' });
    stockFindFirstOrThrow.mockResolvedValue({ id: 'st-1', quantity: 7, reserved: 0 });

    await service.commitOrderSale(tx as never, {
      tenantId: 'tenant-a',
      warehouseId: 'wh-1',
      variantId: 'var-1',
      quantity: 3,
      orderId: 'ord-1',
      orderNumber: 'ORD-1',
    });

    expect(stockUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { quantity: 7, reserved: 0 },
      }),
    );
    expect(movementCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type: StockMovementType.SALE,
          quantity: -3,
          referenceType: 'ORDER',
          referenceId: 'ord-1',
        }),
      }),
    );
  });
});

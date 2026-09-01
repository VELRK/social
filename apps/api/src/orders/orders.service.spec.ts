import { BadRequestException } from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import { OrdersService } from './orders.service';

describe('OrdersService tenant isolation', () => {
  const findMany = jest.fn();
  const count = jest.fn();
  const findFirst = jest.fn();
  const prisma = {
    $transaction: jest.fn(async (ops: unknown[]) => Promise.all(ops as Promise<unknown>[])),
    order: { findMany, count, findFirst },
  };
  const service = new OrdersService(
    prisma as never,
    { record: jest.fn() } as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    { assertLimit: jest.fn() } as never,
  );
  const actor = {
    userId: 'u1',
    tenantId: 'tenant-a',
    email: 'a@a.a',
    isPlatformUser: false,
    isPlatformTenant: false,
    permissions: ['orders.view'],
    roleCodes: ['STAFF'],
  };

  it('lists orders only for the actor tenant', async () => {
    findMany.mockResolvedValue([]);
    count.mockResolvedValue(0);
    await service.list(actor, { page: 1, pageSize: 20 });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-a' }),
      }),
    );
  });

  it('does not load an order from another tenant', async () => {
    findFirst.mockResolvedValue(null);
    await expect(service.findOne(actor, 'order-b')).rejects.toThrow('Order not found');
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'order-b', tenantId: 'tenant-a' }),
      }),
    );
  });

  it('rejects an illegal lifecycle jump', async () => {
    findFirst.mockResolvedValue({
      id: 'o1',
      tenantId: 'tenant-a',
      orderStatus: OrderStatus.DELIVERED,
      items: [],
      shipments: [],
      payments: [],
    });
    await expect(service.transition(actor, 'o1', OrderStatus.PENDING)).rejects.toThrow(
      'Cannot move order from DELIVERED to PENDING',
    );
  });
});

describe('OrdersService oversell protection', () => {
  const actor = {
    userId: 'u1',
    tenantId: 'tenant-a',
    email: 'a@a.a',
    isPlatformUser: false,
    isPlatformTenant: false,
    permissions: ['orders.create'],
    roleCodes: ['STAFF'],
  };

  it('does not complete an order when stock is insufficient', async () => {
    const audit = { record: jest.fn() };
    const reserveForOrder = jest
      .fn()
      .mockRejectedValue(new BadRequestException({ message: 'Insufficient stock for this sale' }));
    const inventory = {
      ensureDefaultWarehouse: jest.fn().mockResolvedValue({ id: 'wh-1' }),
      reserveForOrder,
    };
    const offers = {
      bestDiscount: jest.fn().mockResolvedValue({ discount: new Prisma.Decimal(0), offer: null }),
    };
    const shipping = { quote: jest.fn().mockResolvedValue(new Prisma.Decimal(0)) };
    const payments = { chargeForOrder: jest.fn() };
    const orderCreate = jest.fn().mockResolvedValue({ id: 'ord-1' });
    const tx = {
      warehouse: { findFirst: jest.fn() },
      productVariant: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'var-1',
          tenantId: 'tenant-a',
          productId: 'p1',
          sku: 'SKU',
          price: new Prisma.Decimal(100),
          salePrice: null,
          product: { name: 'Tee', productCode: 'PRD', deletedAt: null, categoryId: null },
        }),
      },
      order: {
        create: orderCreate,
        count: jest.fn().mockResolvedValue(0),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      orderItem: { create: jest.fn().mockResolvedValue({ id: 'oi-1' }) },
      orderEvent: { create: jest.fn() },
      coupon: { update: jest.fn() },
      couponRedemption: { create: jest.fn() },
      customer: { update: jest.fn() },
    };
    const prisma = {
      customer: { findFirst: jest.fn().mockResolvedValue({ id: 'c1', tenantId: 'tenant-a' }) },
      customerAddress: {
        findFirst: jest.fn().mockResolvedValue({
          name: 'Priya',
          phone: '1',
          line1: '12 Anna Salai',
          line2: null,
          city: 'Chennai',
          state: 'TN',
          postalCode: '600002',
          country: 'IN',
        }),
      },
      $transaction: jest.fn(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
      order: { findFirst: jest.fn(), findMany: jest.fn(), count: jest.fn() },
    };
    const service = new OrdersService(
      prisma as never,
      audit as never,
      inventory as never,
      { evaluate: jest.fn() } as never,
      offers as never,
      shipping as never,
      payments as never,
      { assertLimit: jest.fn() } as never,
    );

    await expect(
      service.create(actor, { customerId: 'c1', items: [{ variantId: 'var-1', quantity: 99 }] }),
    ).rejects.toThrow();

    expect(reserveForOrder).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        tenantId: 'tenant-a',
        variantId: 'var-1',
        quantity: 99,
        orderId: 'ord-1',
      }),
    );
    expect(payments.chargeForOrder).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });
});

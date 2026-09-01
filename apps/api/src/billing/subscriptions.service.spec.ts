import { SubscriptionsService } from './subscriptions.service';

const tenantActor = {
  userId: 'u1',
  tenantId: 'tenant-a',
  email: 'a@a.a',
  isPlatformUser: false,
  isPlatformTenant: false,
  permissions: ['subscriptions.view'],
  roleCodes: ['BUSINESS_OWNER'],
};

const platformActor = {
  ...tenantActor,
  tenantId: 'platform',
  isPlatformUser: true,
  isPlatformTenant: true,
};

describe('SubscriptionsService tenant isolation', () => {
  const findMany = jest.fn();
  const count = jest.fn();
  const findFirst = jest.fn();
  const prisma = {
    $transaction: jest.fn(async (ops: unknown[]) => Promise.all(ops as Promise<unknown>[])),
    subscription: { findMany, count, findFirst },
    subscriptionInvoice: { findMany: jest.fn(), count: jest.fn(), findFirst: jest.fn() },
    tenant: { findFirst: jest.fn() },
    plan: { findFirst: jest.fn() },
  };
  const service = new SubscriptionsService(prisma as never, { record: jest.fn() } as never);

  beforeEach(() => {
    jest.clearAllMocks();
    findMany.mockResolvedValue([]);
    count.mockResolvedValue(0);
  });

  it('lists only the actor tenant subscriptions', async () => {
    await service.list(tenantActor, { page: 1, pageSize: 20 });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenantId: 'tenant-a' },
      }),
    );
  });

  it('does not load another tenant subscription by id', async () => {
    findFirst.mockResolvedValue(null);
    await expect(service.findOne(tenantActor, 'sub-from-tenant-b')).rejects.toThrow(
      'Subscription not found',
    );
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'sub-from-tenant-b', tenantId: 'tenant-a' },
      }),
    );
  });

  it('lists invoices only for the actor tenant', async () => {
    prisma.subscriptionInvoice.findMany.mockResolvedValue([]);
    prisma.subscriptionInvoice.count.mockResolvedValue(0);
    await service.listInvoices(tenantActor, { page: 1, pageSize: 20 });
    expect(prisma.subscriptionInvoice.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenantId: 'tenant-a' },
      }),
    );
  });

  it('rejects subscription assignment from a business tenant', async () => {
    await expect(
      service.assign(tenantActor, { tenantId: 'tenant-b', planId: 'plan-1' }),
    ).rejects.toThrow('Only the platform can assign subscriptions');
  });

  it('rejects cancel from a business tenant', async () => {
    await expect(service.cancel(tenantActor, 'sub-1')).rejects.toThrow(
      'Only the platform can cancel subscriptions',
    );
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('lets the platform list subscriptions across tenants', async () => {
    await service.list(platformActor, { page: 1, pageSize: 20 });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {},
      }),
    );
  });
});

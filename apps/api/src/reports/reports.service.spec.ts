import { ReportsService } from './reports.service';

describe('ReportsService tenant isolation', () => {
  const orderAggregate = jest.fn();
  const queryRaw = jest.fn();
  const orderCount = jest.fn();
  const orderGroupBy = jest.fn();
  const orderFindMany = jest.fn();
  const customerCount = jest.fn();
  const customerFindMany = jest.fn();
  const stockFindMany = jest.fn();
  const paymentGroupBy = jest.fn();
  const paymentFindMany = jest.fn();
  const requireFeature = jest.fn();

  const prisma = {
    $queryRaw: queryRaw,
    order: {
      aggregate: orderAggregate,
      count: orderCount,
      groupBy: orderGroupBy,
      findMany: orderFindMany,
    },
    customer: { count: customerCount, findMany: customerFindMany },
    stock: { findMany: stockFindMany },
    payment: { groupBy: paymentGroupBy, findMany: paymentFindMany },
  };

  const service = new ReportsService(prisma as never, { requireFeature } as never);
  const actor = {
    userId: 'u1',
    tenantId: 'tenant-a',
    email: 'a@a.a',
    isPlatformUser: false,
    isPlatformTenant: false,
    permissions: ['reports.view'],
    roleCodes: ['STAFF'],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    orderAggregate.mockResolvedValue({ _sum: { total: 0, tax: 0, discount: 0 }, _count: 0 });
    queryRaw.mockResolvedValue([]);
    orderCount.mockResolvedValue(0);
    orderGroupBy.mockResolvedValue([]);
    orderFindMany.mockResolvedValue([]);
    customerCount.mockResolvedValue(0);
    customerFindMany.mockResolvedValue([]);
    stockFindMany.mockResolvedValue([]);
    paymentGroupBy.mockResolvedValue([]);
    paymentFindMany.mockResolvedValue([]);
  });

  it('scopes sales aggregation to the actor tenant', async () => {
    await service.run(actor, 'sales', {});
    expect(orderAggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-a' }),
      }),
    );
  });

  it('scopes inventory to the actor tenant', async () => {
    await service.run(actor, 'inventory', {});
    expect(stockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-a' }),
      }),
    );
  });

  it('scopes customer reports to the actor tenant', async () => {
    await service.run(actor, 'customers', {});
    expect(customerFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-a', deletedAt: null }),
      }),
    );
  });

  it('requires the advanced reports flag for tax', async () => {
    requireFeature.mockResolvedValue(undefined);
    await service.run(actor, 'tax', {});
    expect(requireFeature).toHaveBeenCalledWith('tenant-a', 'advanced_reports_enabled');
  });

  it('does not load another tenant sales data', async () => {
    await service.run(actor, 'orders', {});
    expect(orderCount).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-a' }),
      }),
    );
    expect(orderFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-a' }),
      }),
    );
  });
});

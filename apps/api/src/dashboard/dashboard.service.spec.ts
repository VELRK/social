import { DashboardService } from './dashboard.service';

describe('DashboardService tenant isolation', () => {
  const userCount = jest.fn();
  const roleCount = jest.fn();
  const productCount = jest.fn();
  const stockFindMany = jest.fn();
  const orderCount = jest.fn();
  const orderAggregate = jest.fn();
  const customerCount = jest.fn();
  const auditFindMany = jest.fn();
  const orderFindMany = jest.fn();
  const orderItemGroupBy = jest.fn();

  const prisma = {
    $queryRaw: jest.fn().mockResolvedValue([]),
    user: { count: userCount },
    role: { count: roleCount },
    product: { count: productCount },
    stock: { findMany: stockFindMany },
    order: { count: orderCount, aggregate: orderAggregate, findMany: orderFindMany, groupBy: jest.fn().mockResolvedValue([]) },
    customer: { count: customerCount },
    auditLog: { findMany: auditFindMany },
    orderItem: { groupBy: orderItemGroupBy },
  };

  const service = new DashboardService(prisma as never);
  const actor = {
    userId: 'u1',
    tenantId: 'tenant-a',
    email: 'a@a.a',
    isPlatformUser: false,
    isPlatformTenant: false,
    permissions: ['dashboard.view', 'orders.view', 'customers.view', 'products.view', 'inventory.view'],
    roleCodes: ['OWNER'],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    userCount.mockResolvedValue(0);
    roleCount.mockResolvedValue(0);
    productCount.mockResolvedValue(0);
    stockFindMany.mockResolvedValue([]);
    orderCount.mockResolvedValue(0);
    orderAggregate.mockResolvedValue({ _sum: { total: 0 } });
    customerCount.mockResolvedValue(0);
    auditFindMany.mockResolvedValue([]);
    orderFindMany.mockResolvedValue([]);
    orderItemGroupBy.mockResolvedValue([]);
  });

  it('counts orders only for the actor tenant', async () => {
    await service.summary(actor);
    expect(orderCount).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ tenantId: 'tenant-a' }) }));
    expect(orderFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ tenantId: 'tenant-a' }) }),
    );
    expect(orderItemGroupBy).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ tenantId: 'tenant-a' }) }),
    );
    expect(customerCount).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ tenantId: 'tenant-a' }) }),
    );
  });
});

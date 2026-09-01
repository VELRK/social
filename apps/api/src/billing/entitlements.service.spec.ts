import { EntitlementsService } from './entitlements.service';

describe('EntitlementsService', () => {
  const tenantFindFirst = jest.fn();
  const subscriptionFindFirst = jest.fn();
  const featureFlagFindUnique = jest.fn();
  const userTenantCount = jest.fn();
  const productCount = jest.fn();
  const orderCount = jest.fn();

  const prisma = {
    tenant: { findFirst: tenantFindFirst },
    subscription: { findFirst: subscriptionFindFirst },
    featureFlag: { findUnique: featureFlagFindUnique },
    userTenant: { count: userTenantCount },
    product: { count: productCount },
    order: { count: orderCount },
  };

  const service = new EntitlementsService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('does not apply plan limits to the platform tenant', async () => {
    tenantFindFirst.mockResolvedValue({ id: 'platform', isPlatform: true, deletedAt: null });
    await expect(service.assertLimit('platform', 'users')).resolves.toBeUndefined();
    expect(userTenantCount).not.toHaveBeenCalled();
  });

  it('rejects when the business has no active subscription', async () => {
    tenantFindFirst.mockResolvedValue({ id: 'tenant-a', isPlatform: false, deletedAt: null });
    subscriptionFindFirst.mockResolvedValue(null);
    await expect(service.assertLimit('tenant-a', 'products')).rejects.toThrow(
      'This business has no active subscription',
    );
  });

  it('rejects when usage is at the plan limit', async () => {
    tenantFindFirst.mockResolvedValue({ id: 'tenant-a', isPlatform: false, deletedAt: null });
    subscriptionFindFirst.mockResolvedValue({
      status: 'ACTIVE',
      currentPeriodEnd: new Date(Date.now() + 86_400_000),
      plan: { maxUsers: 2, maxProducts: 50, maxOrders: 100, features: [] },
    });
    userTenantCount.mockResolvedValue(2);
    await expect(service.assertLimit('tenant-a', 'users')).rejects.toThrow(
      'Plan limit reached for users (2)',
    );
    expect(userTenantCount).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-a' }),
      }),
    );
  });

  it('counts products only for the requested tenant', async () => {
    tenantFindFirst.mockResolvedValue({ id: 'tenant-a', isPlatform: false, deletedAt: null });
    subscriptionFindFirst.mockResolvedValue({
      status: 'ACTIVE',
      currentPeriodEnd: new Date(Date.now() + 86_400_000),
      plan: { maxUsers: 10, maxProducts: 5, maxOrders: 100, features: [] },
    });
    productCount.mockResolvedValue(1);
    await expect(service.assertLimit('tenant-a', 'products')).resolves.toBeUndefined();
    expect(productCount).toHaveBeenCalledWith({
      where: { tenantId: 'tenant-a', deletedAt: null },
    });
  });

  it('requires a server-side feature flag before multi-warehouse use', async () => {
    tenantFindFirst.mockResolvedValue({ id: 'tenant-a', isPlatform: false, deletedAt: null });
    featureFlagFindUnique.mockResolvedValue(null);
    subscriptionFindFirst.mockResolvedValue({
      plan: { features: [{ code: 'multi_warehouse_enabled', enabled: false }] },
    });
    await expect(service.requireFeature('tenant-a', 'multi_warehouse_enabled')).rejects.toThrow(
      'Feature is not enabled on this plan: multi_warehouse_enabled',
    );
  });
});

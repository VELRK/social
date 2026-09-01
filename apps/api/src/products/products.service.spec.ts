import { ProductsService } from './products.service';

describe('ProductsService tenant isolation', () => {
  const findMany = jest.fn();
  const count = jest.fn();
  const findFirst = jest.fn();
  const prisma = {
    $transaction: jest.fn(async (ops: unknown[]) => Promise.all(ops as Promise<unknown>[])),
    product: { findMany, count, findFirst },
    mediaAsset: { findMany: jest.fn() },
  };
  const service = new ProductsService(
    prisma as never,
    { record: jest.fn() } as never,
    {} as never,
    { assertLimit: jest.fn() } as never,
  );
  const actor = {
    userId: 'u1',
    tenantId: 'tenant-a',
    email: 'a@a.a',
    isPlatformUser: false,
    isPlatformTenant: false,
    permissions: ['products.view'],
    roleCodes: ['STAFF'],
  };

  it('scopes product listing to the actor tenant', async () => {
    findMany.mockResolvedValue([]);
    count.mockResolvedValue(0);
    (prisma.mediaAsset.findMany as jest.Mock).mockResolvedValue([]);
    await service.list(actor, { page: 1, pageSize: 20 });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-a', deletedAt: null }),
      }),
    );
  });

  it('finds a product only inside the actor tenant', async () => {
    findFirst.mockResolvedValue(null);
    await expect(service.findOne(actor, 'product-from-tenant-b')).rejects.toThrow('Product not found');
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'product-from-tenant-b', tenantId: 'tenant-a' }),
      }),
    );
  });
});

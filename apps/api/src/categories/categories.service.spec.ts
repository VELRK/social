import { CategoriesService } from './categories.service';

describe('CategoriesService tenant isolation', () => {
  const findMany = jest.fn();
  const count = jest.fn();
  const findFirst = jest.fn();
  const prisma = {
    $transaction: jest.fn(async (ops: unknown[]) => Promise.all(ops as Promise<unknown>[])),
    category: { findMany, count, findFirst },
  };
  const service = new CategoriesService(prisma as never, { record: jest.fn() } as never);
  const actor = {
    userId: 'u1',
    tenantId: 'tenant-a',
    email: 'a@a.a',
    isPlatformUser: false,
    isPlatformTenant: false,
    permissions: ['categories.view'],
    roleCodes: ['STAFF'],
  };

  it('lists categories only for the actor tenant', async () => {
    findMany.mockResolvedValue([]);
    count.mockResolvedValue(0);
    await service.list(actor, { page: 1, pageSize: 20 });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-a', deletedAt: null }),
      }),
    );
  });

  it('does not load a category from another tenant', async () => {
    findFirst.mockResolvedValue(null);
    await expect(service.findOne(actor, 'cat-from-tenant-b')).rejects.toThrow('Category not found');
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'cat-from-tenant-b', tenantId: 'tenant-a' }),
      }),
    );
  });
});

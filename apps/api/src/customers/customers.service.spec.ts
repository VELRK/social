import { CustomersService } from './customers.service';

describe('CustomersService tenant isolation', () => {
  const findMany = jest.fn();
  const count = jest.fn();
  const findFirst = jest.fn();
  const prisma = {
    $transaction: jest.fn(async (ops: unknown[]) => Promise.all(ops as Promise<unknown>[])),
    customer: { findMany, count, findFirst },
  };
  const service = new CustomersService(prisma as never, { record: jest.fn() } as never);
  const actor = {
    userId: 'u1',
    tenantId: 'tenant-a',
    email: 'a@a.a',
    isPlatformUser: false,
    isPlatformTenant: false,
    permissions: ['customers.view'],
    roleCodes: ['STAFF'],
  };

  it('lists customers only for the actor tenant', async () => {
    findMany.mockResolvedValue([]);
    count.mockResolvedValue(0);
    await service.list(actor, { page: 1, pageSize: 20 });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-a', deletedAt: null }),
      }),
    );
  });

  it('does not load a customer from another tenant', async () => {
    findFirst.mockResolvedValue(null);
    await expect(service.findOne(actor, 'cust-b')).rejects.toThrow('Customer not found');
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'cust-b', tenantId: 'tenant-a' }),
      }),
    );
  });
});

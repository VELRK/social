import { UsersService } from './users.service';

describe('UsersService tenant isolation', () => {
  const findMany = jest.fn();
  const count = jest.fn();
  const prisma = {
    $transaction: jest.fn(async (ops: unknown[]) => Promise.all(ops as Promise<unknown>[])),
    user: { findMany, count, findFirst: jest.fn() },
  };
  const service = new UsersService(
    prisma as never,
    { record: jest.fn() } as never,
    {} as never,
    { assertLimit: jest.fn() } as never,
  );

  it('scopes user listing to the actor tenant', async () => {
    findMany.mockResolvedValue([]);
    count.mockResolvedValue(0);
    await service.list(
      {
        userId: 'u1',
        tenantId: 'tenant-a',
        email: 'a@a.a',
        isPlatformUser: false,
        isPlatformTenant: false,
        permissions: ['users.view'],
        roleCodes: ['STAFF'],
      },
      { page: 1, pageSize: 20 },
    );
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          memberships: { some: { tenantId: 'tenant-a' } },
        }),
      }),
    );
  });

  it('finds a user only inside the actor tenant', async () => {
    prisma.user.findFirst.mockResolvedValue(null);
    await expect(
      service.findOne(
        {
          userId: 'u1',
          tenantId: 'tenant-a',
          email: 'a@a.a',
          isPlatformUser: false,
          isPlatformTenant: false,
          permissions: ['users.view'],
          roleCodes: ['STAFF'],
        },
        'user-from-tenant-b',
      ),
    ).rejects.toThrow('User not found');
    expect(prisma.user.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'user-from-tenant-b',
          memberships: { some: { tenantId: 'tenant-a' } },
        }),
      }),
    );
  });
});

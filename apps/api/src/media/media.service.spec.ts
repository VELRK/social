import { MediaService } from './media.service';

describe('MediaService tenant isolation', () => {
  const findMany = jest.fn();
  const findFirst = jest.fn();
  const prisma = {
    mediaAsset: { findMany, findFirst, delete: jest.fn(), updateMany: jest.fn(), update: jest.fn(), create: jest.fn(), count: jest.fn() },
    product: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  };
  const service = new MediaService(prisma as never, { record: jest.fn() } as never);
  const actor = {
    userId: 'u1',
    tenantId: 'tenant-a',
    email: 'a@a.a',
    isPlatformUser: false,
    isPlatformTenant: false,
    permissions: ['products.update'],
    roleCodes: ['OWNER'],
  };

  it('lists media only for the actor tenant', async () => {
    findMany.mockResolvedValue([]);
    await service.list(actor, 'PRODUCT', 'prod-1');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-a', ownerType: 'PRODUCT', ownerId: 'prod-1' }),
      }),
    );
  });

  it('refuses to make a video the main image', async () => {
    findFirst.mockResolvedValue({ id: 'm1', tenantId: 'tenant-a', kind: 'VIDEO' });
    await expect(service.setPrimary(actor, 'm1')).rejects.toThrow('Only images can be the main product photo');
  });
});

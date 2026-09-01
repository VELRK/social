import { PaymentLinksService } from './payment-links.service';

describe('PaymentLinksService tenant isolation', () => {
  const findMany = jest.fn();
  const findFirst = jest.fn();
  const create = jest.fn();
  const prisma = {
    product: { findFirst },
    productVariant: { findFirst },
    paymentLink: { findMany, findFirst, findUnique: jest.fn(), create, update: jest.fn() },
  };
  const conversions = { recordConversion: jest.fn() };
  const service = new PaymentLinksService(prisma as never, { record: jest.fn() } as never, conversions as never);
  const actor = {
    userId: 'u1',
    tenantId: 'tenant-a',
    email: 'a@a.a',
    isPlatformUser: false,
    isPlatformTenant: false,
    permissions: ['products.update'],
    roleCodes: ['OWNER'],
  };

  it('lists payment links only for the actor tenant and product', async () => {
    findFirst.mockResolvedValue({ id: 'prod-1', name: 'Towel', tenantId: 'tenant-a' });
    findMany.mockResolvedValue([]);
    await service.listForProduct(actor, 'prod-1');
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'prod-1', tenantId: 'tenant-a' }),
      }),
    );
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-a', productId: 'prod-1', deletedAt: null }),
      }),
    );
  });

  it('does not load another tenant product when creating a link', async () => {
    findFirst.mockResolvedValue(null);
    await expect(service.create(actor, 'prod-b', { title: 'Pay' })).rejects.toThrow('Product not found');
  });
});

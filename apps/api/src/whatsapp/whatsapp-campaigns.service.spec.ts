import { WhatsAppCampaignsService } from './whatsapp-campaigns.service';

describe('WhatsAppCampaignsService tenant isolation', () => {
  const findMany = jest.fn();
  const count = jest.fn();
  const findFirst = jest.fn();
  const prisma = {
    $transaction: jest.fn(async (ops: unknown[]) => Promise.all(ops as Promise<unknown>[])),
    whatsAppCampaign: { findMany, count, findFirst, update: jest.fn() },
    whatsAppTemplate: { findFirst: jest.fn() },
    paymentLink: { findFirst: jest.fn() },
    customer: { findMany: jest.fn() },
    whatsAppMessage: { create: jest.fn() },
  };
  const entitlements = { requireFeature: jest.fn() };
  const accounts = { ensure: jest.fn() };
  const meta = { sendTemplate: jest.fn() };
  const service = new WhatsAppCampaignsService(
    prisma as never,
    { record: jest.fn() } as never,
    entitlements as never,
    accounts as never,
    meta as never,
  );
  const actor = {
    userId: 'u1',
    tenantId: 'tenant-a',
    email: 'a@a.a',
    isPlatformUser: false,
    isPlatformTenant: false,
    permissions: ['whatsapp.view', 'whatsapp.send'],
    roleCodes: ['OWNER'],
  };

  beforeEach(() => {
    entitlements.requireFeature.mockResolvedValue(undefined);
  });

  it('lists campaigns only for the actor tenant', async () => {
    findMany.mockResolvedValue([]);
    count.mockResolvedValue(0);
    await service.list(actor, { page: 1, pageSize: 20 });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-a', deletedAt: null }),
      }),
    );
  });

  it('does not load a campaign from another tenant', async () => {
    findFirst.mockResolvedValue(null);
    await expect(service.findOne(actor, 'camp-b')).rejects.toThrow('Campaign not found');
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'camp-b', tenantId: 'tenant-a' }),
      }),
    );
  });

  it('does not run a campaign owned by another tenant', async () => {
    findFirst.mockResolvedValue(null);
    await expect(service.run(actor, 'camp-b')).rejects.toThrow('Campaign not found');
  });
});

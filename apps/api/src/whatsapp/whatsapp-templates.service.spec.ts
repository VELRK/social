import { WhatsAppTemplatesService } from './whatsapp-templates.service';

describe('WhatsAppTemplatesService tenant isolation', () => {
  const findMany = jest.fn();
  const count = jest.fn();
  const findFirst = jest.fn();
  const prisma = {
    $transaction: jest.fn(async (ops: unknown[]) => Promise.all(ops as Promise<unknown>[])),
    whatsAppTemplate: { findMany, count, findFirst },
  };
  const entitlements = { requireFeature: jest.fn() };
  const service = new WhatsAppTemplatesService(prisma as never, { record: jest.fn() } as never, entitlements as never);
  const actor = {
    userId: 'u1',
    tenantId: 'tenant-a',
    email: 'a@a.a',
    isPlatformUser: false,
    isPlatformTenant: false,
    permissions: ['whatsapp.view'],
    roleCodes: ['OWNER'],
  };

  beforeEach(() => {
    entitlements.requireFeature.mockResolvedValue(undefined);
  });

  it('lists templates only for the actor tenant', async () => {
    findMany.mockResolvedValue([]);
    count.mockResolvedValue(0);
    await service.list(actor, { page: 1, pageSize: 20 });
    expect(entitlements.requireFeature).toHaveBeenCalledWith('tenant-a', 'whatsapp_enabled');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-a', deletedAt: null }),
      }),
    );
  });

  it('does not load a template from another tenant', async () => {
    findFirst.mockResolvedValue(null);
    await expect(service.findOne(actor, 'tpl-b')).rejects.toThrow('Template not found');
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'tpl-b', tenantId: 'tenant-a' }),
      }),
    );
  });
});

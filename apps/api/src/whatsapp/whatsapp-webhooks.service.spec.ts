import { WhatsAppWebhooksService } from './whatsapp-webhooks.service';

describe('WhatsAppWebhooksService', () => {
  const create = jest.fn();
  const update = jest.fn();
  const findFirst = jest.fn();
  const findUnique = jest.fn();
  const findMany = jest.fn();
  const count = jest.fn();
  const conversionCreate = jest.fn();
  const prisma = {
    whatsAppWebhookEvent: { create, update, findFirst },
    whatsAppAccount: { findFirst, findUnique, update },
    whatsAppMessage: { findFirst, update },
    whatsAppCampaign: { update },
    whatsAppConversion: { create: conversionCreate, findMany, count },
    $transaction: jest.fn(async (ops: unknown[]) => Promise.all(ops as Promise<unknown>[])),
  };
  const service = new WhatsAppWebhooksService(prisma as never, { requireFeature: jest.fn() } as never);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('accepts a matching verify token', async () => {
    findFirst.mockResolvedValue({ id: 'acc-1', tenantId: 'tenant-a' });
    await expect(
      service.verify({ 'hub.mode': 'subscribe', 'hub.verify_token': 'secret', 'hub.challenge': '12345' }),
    ).resolves.toBe('12345');
  });

  it('stores a webhook once and ignores duplicates', async () => {
    create.mockResolvedValue({ id: 'e1' });
    findUnique.mockResolvedValue({ id: 'acc-1', tenantId: 'tenant-a' });
    update.mockResolvedValue({});
    const payload = {
      entry: [
        {
          changes: [
            {
              value: {
                metadata: { phone_number_id: '123' },
                statuses: [{ id: 'wamid.1', status: 'delivered' }],
              },
            },
          ],
        },
      ],
    };
    const first = await service.ingest(payload);
    expect(first.duplicate).toBe(false);
    create.mockRejectedValue({ code: 'P2002' });
    const second = await service.ingest(payload);
    expect(second.duplicate).toBe(true);
  });

  it('lists conversions scoped to the actor tenant', async () => {
    findMany.mockResolvedValue([]);
    count.mockResolvedValue(0);
    const actor = {
      userId: 'u1',
      tenantId: 'tenant-a',
      email: 'a@a.a',
      isPlatformUser: false,
      isPlatformTenant: false,
      permissions: ['whatsapp.view'],
      roleCodes: ['OWNER'],
    };
    await service.listConversions(actor, { page: 1, pageSize: 20 });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-a' }),
      }),
    );
  });
});

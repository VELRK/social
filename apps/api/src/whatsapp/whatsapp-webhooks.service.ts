import { Injectable } from '@nestjs/common';
import { Prisma, WhatsAppConversionType, WhatsAppMessageStatus } from '@prisma/client';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { EntitlementsService } from '../billing/entitlements.service';
import { AuthUser } from '../auth/auth.types';
import { invalid } from '../common/http/errors';
import { QueryConversionsDto } from './dto/whatsapp.dto';
import { normalizePhone } from './phone';

type MetaPayload = {
  object?: string;
  entry?: Array<{
    id?: string;
    changes?: Array<{
      field?: string;
      value?: {
        metadata?: { phone_number_id?: string };
        statuses?: Array<{ id?: string; status?: string; timestamp?: string; recipient_id?: string }>;
        messages?: Array<{
          from?: string;
          id?: string;
          timestamp?: string;
          type?: string;
          text?: { body?: string };
          button?: { text?: string; payload?: string };
        }>;
      };
    }>;
  }>;
};

@Injectable()
export class WhatsAppWebhooksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async verify(query: { 'hub.mode'?: string; 'hub.verify_token'?: string; 'hub.challenge'?: string }) {
    if (query['hub.mode'] !== 'subscribe' || !query['hub.verify_token'] || !query['hub.challenge']) {
      invalid('Invalid Meta webhook verification request');
    }
    const token = query['hub.verify_token'];
    const envToken = process.env.META_VERIFY_TOKEN;
    const match =
      (envToken && envToken === token) ||
      (await this.prisma.whatsAppAccount.findFirst({ where: { verifyToken: token } }));
    if (!match) invalid('Verify token does not match');
    return query['hub.challenge'];
  }

  async ingest(payload: MetaPayload) {
    const eventId = this.eventId(payload);
    try {
      await this.prisma.whatsAppWebhookEvent.create({
        data: {
          eventId,
          payload: payload as Prisma.InputJsonValue,
          phoneNumberId: this.phoneNumberId(payload),
        },
      });
    } catch (err) {
      if (this.isUnique(err)) return { duplicate: true, eventId };
      throw err;
    }

    const phoneNumberId = this.phoneNumberId(payload);
    const account = phoneNumberId
      ? await this.prisma.whatsAppAccount.findUnique({ where: { phoneNumberId } })
      : null;
    if (account) {
      await this.prisma.whatsAppWebhookEvent.update({
        where: { eventId },
        data: { tenantId: account.tenantId },
      });
      await this.prisma.whatsAppAccount.update({
        where: { id: account.id },
        data: { lastWebhookAt: new Date() },
      });
      await this.applyChanges(account.tenantId, payload);
    }

    await this.prisma.whatsAppWebhookEvent.update({
      where: { eventId },
      data: { processed: true },
    });
    return { duplicate: false, eventId, tenantId: account?.tenantId ?? null };
  }

  async listConversions(actor: AuthUser, query: QueryConversionsDto) {
    await this.entitlements.requireFeature(actor.tenantId, 'whatsapp_enabled');
    const where: Prisma.WhatsAppConversionWhereInput = { tenantId: actor.tenantId };
    if (query.type) where.type = query.type as WhatsAppConversionType;
    if (query.campaignId) where.campaignId = query.campaignId;
    if (query.search) {
      where.OR = [{ phone: { contains: query.search } }, { eventKey: { contains: query.search } }];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.whatsAppConversion.findMany({
        where,
        orderBy: { occurredAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.whatsAppConversion.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async recordConversion(input: {
    tenantId: string;
    campaignId?: string | null;
    messageId?: string | null;
    customerId?: string | null;
    eventKey: string;
    type: WhatsAppConversionType;
    source: string;
    phone?: string | null;
    metadata?: Prisma.InputJsonValue;
    occurredAt?: Date;
  }) {
    try {
      await this.prisma.whatsAppConversion.create({
        data: {
          tenantId: input.tenantId,
          campaignId: input.campaignId ?? null,
          messageId: input.messageId ?? null,
          customerId: input.customerId ?? null,
          eventKey: input.eventKey,
          type: input.type,
          source: input.source,
          phone: input.phone ?? null,
          metadata: input.metadata,
          occurredAt: input.occurredAt ?? new Date(),
        },
      });
    } catch (err) {
      if (this.isUnique(err)) return { duplicate: true };
      throw err;
    }
    if (input.campaignId) {
      await this.prisma.whatsAppCampaign.update({
        where: { id: input.campaignId },
        data: { conversionCount: { increment: 1 } },
      });
    }
    return { duplicate: false };
  }

  private async applyChanges(tenantId: string, payload: MetaPayload) {
    for (const entry of payload.entry ?? []) {
      for (const change of entry.changes ?? []) {
        for (const status of change.value?.statuses ?? []) {
          if (!status.id) continue;
          const row = await this.prisma.whatsAppMessage.findFirst({
            where: { tenantId, metaMessageId: status.id },
          });
          if (!row) continue;
          const next = this.mapStatus(status.status);
          if (!next) continue;
          await this.prisma.whatsAppMessage.update({
            where: { id: row.id },
            data: {
              status: next,
              deliveredAt: next === WhatsAppMessageStatus.DELIVERED ? new Date() : row.deliveredAt,
              readAt: next === WhatsAppMessageStatus.READ ? new Date() : row.readAt,
              failedAt: next === WhatsAppMessageStatus.FAILED ? new Date() : row.failedAt,
            },
          });
          if (next === WhatsAppMessageStatus.DELIVERED) {
            await this.prisma.whatsAppCampaign.update({
              where: { id: row.campaignId },
              data: { deliveredCount: { increment: 1 } },
            });
          }
        }
        for (const message of change.value?.messages ?? []) {
          const phone = normalizePhone(message.from);
          if (!phone) continue;
          const prior = await this.prisma.whatsAppMessage.findFirst({
            where: { tenantId, phone },
            orderBy: { createdAt: 'desc' },
          });
          const type =
            message.type === 'button' || message.button
              ? WhatsAppConversionType.BUTTON
              : WhatsAppConversionType.REPLY;
          await this.recordConversion({
            tenantId,
            campaignId: prior?.campaignId,
            messageId: prior?.id,
            customerId: prior?.customerId,
            eventKey: `${tenantId}:msg:${message.id ?? this.hash(JSON.stringify(message))}`,
            type,
            source: 'webhook',
            phone,
            metadata: {
              text: message.text?.body ?? message.button?.text ?? null,
              payload: message.button?.payload ?? null,
            },
          });
          if (prior) {
            await this.prisma.whatsAppCampaign.update({
              where: { id: prior.campaignId },
              data: { repliedCount: { increment: 1 } },
            });
          }
        }
      }
    }
  }

  private mapStatus(status?: string) {
    if (status === 'sent') return WhatsAppMessageStatus.SENT;
    if (status === 'delivered') return WhatsAppMessageStatus.DELIVERED;
    if (status === 'read') return WhatsAppMessageStatus.READ;
    if (status === 'failed') return WhatsAppMessageStatus.FAILED;
    return null;
  }

  private phoneNumberId(payload: MetaPayload) {
    return payload.entry?.[0]?.changes?.[0]?.value?.metadata?.phone_number_id ?? null;
  }

  private eventId(payload: MetaPayload) {
    const status = payload.entry?.[0]?.changes?.[0]?.value?.statuses?.[0];
    const message = payload.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (status?.id && status.status) return `status:${status.id}:${status.status}`;
    if (message?.id) return `msg:${message.id}`;
    return `raw:${this.hash(JSON.stringify(payload))}`;
  }

  private hash(value: string) {
    return createHash('sha256').update(value).digest('hex').slice(0, 40);
  }

  private isUnique(err: unknown) {
    return typeof err === 'object' && err !== null && 'code' in err && (err as { code?: string }).code === 'P2002';
  }
}

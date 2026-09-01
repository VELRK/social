import { Injectable } from '@nestjs/common';
import {
  Prisma,
  WhatsAppAudienceType,
  WhatsAppCampaignStatus,
  WhatsAppMessageStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EntitlementsService } from '../billing/entitlements.service';
import { AuthUser } from '../auth/auth.types';
import { invalid, notFound } from '../common/http/errors';
import {
  CreateWhatsAppCampaignDto,
  QueryWhatsAppListDto,
  UpdateWhatsAppCampaignDto,
} from './dto/whatsapp.dto';
import { MetaCloudAdapter } from './meta-cloud.adapter';
import { WhatsAppAccountService } from './whatsapp-account.service';
import { normalizePhone } from './phone';

@Injectable()
export class WhatsAppCampaignsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly entitlements: EntitlementsService,
    private readonly accounts: WhatsAppAccountService,
    private readonly meta: MetaCloudAdapter,
  ) {}

  async list(actor: AuthUser, query: QueryWhatsAppListDto) {
    await this.entitlements.requireFeature(actor.tenantId, 'whatsapp_enabled');
    const where: Prisma.WhatsAppCampaignWhereInput = { tenantId: actor.tenantId, deletedAt: null };
    if (query.search) where.name = { contains: query.search };
    if (query.status) where.status = query.status as WhatsAppCampaignStatus;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.whatsAppCampaign.findMany({
        where,
        include: { template: { select: { id: true, name: true, language: true, headerType: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.whatsAppCampaign.count({ where }),
    ]);
    return { items: items.map((row) => this.serialize(row)), total, page: query.page, pageSize: query.pageSize };
  }

  async findOne(actor: AuthUser, id: string) {
    await this.entitlements.requireFeature(actor.tenantId, 'whatsapp_enabled');
    const row = await this.prisma.whatsAppCampaign.findFirst({
      where: { id, tenantId: actor.tenantId, deletedAt: null },
      include: {
        template: true,
        messages: { orderBy: { createdAt: 'desc' }, take: 100 },
        conversions: { orderBy: { occurredAt: 'desc' }, take: 50 },
      },
    });
    if (!row) notFound('Campaign not found');
    return this.serialize(row, true);
  }

  async create(actor: AuthUser, dto: CreateWhatsAppCampaignDto) {
    await this.entitlements.requireFeature(actor.tenantId, 'whatsapp_enabled');
    await this.assertTemplate(actor.tenantId, dto.templateId);
    if (dto.paymentLinkId) await this.assertPaymentLink(actor.tenantId, dto.paymentLinkId);
    const row = await this.prisma.whatsAppCampaign.create({
      data: {
        tenantId: actor.tenantId,
        name: dto.name.trim(),
        templateId: dto.templateId,
        audience: dto.audience ?? WhatsAppAudienceType.WITH_PHONE,
        customPhones: dto.customPhones,
        productId: dto.productId || null,
        paymentLinkId: dto.paymentLinkId || null,
      },
      include: { template: { select: { id: true, name: true, language: true, headerType: true } } },
    });
    await this.audit.record({
      action: 'WHATSAPP_CAMPAIGN_CREATED',
      module: 'whatsapp',
      entityType: 'WhatsAppCampaign',
      entityId: row.id,
      tenantId: actor.tenantId,
      newValues: { name: row.name, templateId: row.templateId },
    });
    return this.serialize(row);
  }

  async update(actor: AuthUser, id: string, dto: UpdateWhatsAppCampaignDto) {
    await this.entitlements.requireFeature(actor.tenantId, 'whatsapp_enabled');
    const current = await this.prisma.whatsAppCampaign.findFirst({
      where: { id, tenantId: actor.tenantId, deletedAt: null },
    });
    if (!current) notFound('Campaign not found');
    if (current.status === WhatsAppCampaignStatus.RUNNING) invalid('Stop or wait for the campaign before editing');
    if (dto.templateId) await this.assertTemplate(actor.tenantId, dto.templateId);
    if (dto.paymentLinkId) await this.assertPaymentLink(actor.tenantId, dto.paymentLinkId);
    const row = await this.prisma.whatsAppCampaign.update({
      where: { id },
      data: {
        name: dto.name?.trim() || current.name,
        templateId: dto.templateId ?? current.templateId,
        audience: dto.audience ?? current.audience,
        customPhones: dto.customPhones !== undefined ? dto.customPhones : undefined,
        productId: dto.productId !== undefined ? dto.productId || null : current.productId,
        paymentLinkId: dto.paymentLinkId !== undefined ? dto.paymentLinkId || null : current.paymentLinkId,
      },
      include: { template: { select: { id: true, name: true, language: true, headerType: true } } },
    });
    await this.audit.record({
      action: 'WHATSAPP_CAMPAIGN_UPDATED',
      module: 'whatsapp',
      entityType: 'WhatsAppCampaign',
      entityId: row.id,
      tenantId: actor.tenantId,
    });
    return this.serialize(row);
  }

  async remove(actor: AuthUser, id: string) {
    await this.entitlements.requireFeature(actor.tenantId, 'whatsapp_enabled');
    const current = await this.prisma.whatsAppCampaign.findFirst({
      where: { id, tenantId: actor.tenantId, deletedAt: null },
    });
    if (!current) notFound('Campaign not found');
    if (current.status === WhatsAppCampaignStatus.RUNNING) invalid('A running campaign cannot be deleted');
    await this.prisma.whatsAppCampaign.update({ where: { id }, data: { deletedAt: new Date() } });
    await this.audit.record({
      action: 'WHATSAPP_CAMPAIGN_DELETED',
      module: 'whatsapp',
      entityType: 'WhatsAppCampaign',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return { id };
  }

  async run(actor: AuthUser, id: string) {
    await this.entitlements.requireFeature(actor.tenantId, 'whatsapp_enabled');
    const campaign = await this.prisma.whatsAppCampaign.findFirst({
      where: { id, tenantId: actor.tenantId, deletedAt: null },
      include: { template: true },
    });
    if (!campaign) notFound('Campaign not found');
    if (campaign.status === WhatsAppCampaignStatus.RUNNING) invalid('Campaign is already running');
    if (campaign.status === WhatsAppCampaignStatus.COMPLETED) invalid('Campaign already completed');
    if (
      (campaign.template.headerType === 'IMAGE' || campaign.template.headerType === 'VIDEO') &&
      !campaign.template.headerMediaUrl
    ) {
      invalid('Add an image or video to the template before running this campaign');
    }
    const recipients = await this.resolveRecipients(actor.tenantId, campaign);
    if (!recipients.length) invalid('No recipients with a valid phone number');
    if (recipients.length > 200) invalid('Campaigns are limited to 200 recipients per run');

    const account = await this.accounts.ensure(actor.tenantId);
    await this.prisma.whatsAppCampaign.update({
      where: { id },
      data: {
        status: WhatsAppCampaignStatus.RUNNING,
        startedAt: new Date(),
        totalRecipients: recipients.length,
        sentCount: 0,
        failedCount: 0,
        lastError: null,
      },
    });

    let sentCount = 0;
    let failedCount = 0;
    let lastError: string | null = null;
    for (const recipient of recipients) {
      const result = await this.meta.sendTemplate({
        accessToken: account.accessToken,
        phoneNumberId: account.phoneNumberId,
        to: recipient.phone,
        templateName: campaign.template.name,
        language: campaign.template.language,
        headerType: campaign.template.headerType,
        headerMediaUrl: campaign.template.headerMediaUrl,
        headerText: campaign.template.headerText,
        bodyParams: recipient.name ? [recipient.name] : undefined,
      });
      const failed = Boolean(result.error);
      if (failed) {
        failedCount += 1;
        lastError = result.error ?? 'Send failed';
      } else {
        sentCount += 1;
      }
      await this.prisma.whatsAppMessage.create({
        data: {
          tenantId: actor.tenantId,
          campaignId: campaign.id,
          customerId: recipient.customerId,
          phone: recipient.phone,
          status: failed ? WhatsAppMessageStatus.FAILED : WhatsAppMessageStatus.SENT,
          metaMessageId: result.metaMessageId || null,
          errorMessage: result.error,
          simulated: result.simulated,
          sentAt: failed ? null : new Date(),
          failedAt: failed ? new Date() : null,
        },
      });
    }

    const status =
      failedCount === recipients.length ? WhatsAppCampaignStatus.FAILED : WhatsAppCampaignStatus.COMPLETED;
    const row = await this.prisma.whatsAppCampaign.update({
      where: { id },
      data: {
        status,
        completedAt: new Date(),
        sentCount,
        failedCount,
        lastError,
      },
      include: {
        template: true,
        messages: { orderBy: { createdAt: 'desc' }, take: 100 },
        conversions: { orderBy: { occurredAt: 'desc' }, take: 50 },
      },
    });
    await this.audit.record({
      action: 'WHATSAPP_CAMPAIGN_RUN',
      module: 'whatsapp',
      entityType: 'WhatsAppCampaign',
      entityId: id,
      tenantId: actor.tenantId,
      newValues: { sentCount, failedCount, simulated: !account.accessToken },
    });
    return this.serialize(row, true);
  }

  private async assertTemplate(tenantId: string, templateId: string) {
    const row = await this.prisma.whatsAppTemplate.findFirst({
      where: { id: templateId, tenantId, deletedAt: null },
    });
    if (!row) notFound('Template not found');
  }

  private async assertPaymentLink(tenantId: string, paymentLinkId: string) {
    const row = await this.prisma.paymentLink.findFirst({
      where: { id: paymentLinkId, tenantId, deletedAt: null },
    });
    if (!row) notFound('Payment link not found');
  }

  private async resolveRecipients(tenantId: string, campaign: { audience: WhatsAppAudienceType; customPhones: Prisma.JsonValue }) {
    if (campaign.audience === WhatsAppAudienceType.CUSTOM) {
      const list = Array.isArray(campaign.customPhones) ? campaign.customPhones : [];
      const seen = new Set<string>();
      const recipients: { phone: string; customerId?: string; name?: string }[] = [];
      for (const raw of list) {
        const phone = normalizePhone(String(raw));
        if (!phone || seen.has(phone)) continue;
        seen.add(phone);
        recipients.push({ phone });
      }
      return recipients;
    }
    const customers = await this.prisma.customer.findMany({
      where: { tenantId, deletedAt: null, status: 'ACTIVE', phone: { not: null } },
      select: { id: true, name: true, phone: true },
      take: 200,
    });
    const seen = new Set<string>();
    const recipients: { phone: string; customerId?: string; name?: string }[] = [];
    for (const customer of customers) {
      const phone = normalizePhone(customer.phone);
      if (!phone || seen.has(phone)) continue;
      seen.add(phone);
      recipients.push({ phone, customerId: customer.id, name: customer.name });
    }
    return recipients;
  }

  serialize(
    row: {
      id: string;
      name: string;
      templateId: string;
      audience: WhatsAppAudienceType;
      customPhones: Prisma.JsonValue;
      status: WhatsAppCampaignStatus;
      productId: string | null;
      paymentLinkId: string | null;
      startedAt: Date | null;
      completedAt: Date | null;
      totalRecipients: number;
      sentCount: number;
      deliveredCount: number;
      failedCount: number;
      repliedCount: number;
      conversionCount: number;
      lastError: string | null;
      createdAt: Date;
      updatedAt: Date;
      template?: { id: string; name: string; language: string; headerType: string; body?: string; headerMediaUrl?: string | null };
      messages?: unknown[];
      conversions?: unknown[];
    },
    detail = false,
  ) {
    return {
      id: row.id,
      name: row.name,
      templateId: row.templateId,
      template: row.template ?? null,
      audience: row.audience,
      customPhones: row.customPhones,
      status: row.status,
      productId: row.productId,
      paymentLinkId: row.paymentLinkId,
      startedAt: row.startedAt,
      completedAt: row.completedAt,
      totalRecipients: row.totalRecipients,
      sentCount: row.sentCount,
      deliveredCount: row.deliveredCount,
      failedCount: row.failedCount,
      repliedCount: row.repliedCount,
      conversionCount: row.conversionCount,
      lastError: row.lastError,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      ...(detail ? { messages: row.messages ?? [], conversions: row.conversions ?? [] } : {}),
    };
  }
}

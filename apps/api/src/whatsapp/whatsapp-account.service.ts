import { Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EntitlementsService } from '../billing/entitlements.service';
import { AuthUser } from '../auth/auth.types';
import { UpdateWhatsAppAccountDto } from './dto/whatsapp.dto';
import { maskSecret } from './phone';
import { metaOAuthRedirectUrl, metaWebhookUrl } from '../common/utils/public-urls';

@Injectable()
export class WhatsAppAccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async get(actor: AuthUser) {
    await this.entitlements.requireFeature(actor.tenantId, 'whatsapp_enabled');
    const row = await this.ensure(actor.tenantId);
    return this.serialize(row);
  }

  async update(actor: AuthUser, dto: UpdateWhatsAppAccountDto) {
    await this.entitlements.requireFeature(actor.tenantId, 'whatsapp_enabled');
    const current = await this.ensure(actor.tenantId);
    const accessToken = dto.clearAccessToken
      ? null
      : dto.accessToken?.trim()
        ? dto.accessToken.trim()
        : current.accessToken;
    const verifyToken = dto.verifyToken?.trim() || current.verifyToken;
    const phoneNumberId = dto.phoneNumberId !== undefined ? dto.phoneNumberId.trim() || null : current.phoneNumberId;
    const row = await this.prisma.whatsAppAccount.update({
      where: { tenantId: actor.tenantId },
      data: {
        phoneNumberId,
        wabaId: dto.wabaId !== undefined ? dto.wabaId.trim() || null : current.wabaId,
        businessDisplayName:
          dto.businessDisplayName !== undefined
            ? dto.businessDisplayName.trim() || null
            : current.businessDisplayName,
        accessToken,
        verifyToken,
        appSecret: dto.appSecret !== undefined ? dto.appSecret.trim() || null : current.appSecret,
        isConnected: Boolean(phoneNumberId && accessToken),
      },
    });
    await this.audit.record({
      action: 'WHATSAPP_ACCOUNT_UPDATED',
      module: 'whatsapp',
      entityType: 'WhatsAppAccount',
      entityId: row.id,
      tenantId: actor.tenantId,
      newValues: { phoneNumberId: row.phoneNumberId, isConnected: row.isConnected },
    });
    return this.serialize(row);
  }

  async ensure(tenantId: string) {
    const existing = await this.prisma.whatsAppAccount.findUnique({ where: { tenantId } });
    if (existing) return existing;
    return this.prisma.whatsAppAccount.create({
      data: {
        tenantId,
        verifyToken: randomBytes(16).toString('hex'),
      },
    });
  }

  serialize(row: {
    id: string;
    tenantId: string;
    phoneNumberId: string | null;
    wabaId: string | null;
    businessDisplayName: string | null;
    accessToken: string | null;
    verifyToken: string;
    appSecret: string | null;
    isConnected: boolean;
    lastWebhookAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: row.id,
      phoneNumberId: row.phoneNumberId,
      wabaId: row.wabaId,
      businessDisplayName: row.businessDisplayName,
      accessTokenMasked: maskSecret(row.accessToken),
      hasAccessToken: Boolean(row.accessToken),
      verifyToken: row.verifyToken,
      appSecretMasked: maskSecret(row.appSecret),
      hasAppSecret: Boolean(row.appSecret),
      isConnected: row.isConnected,
      lastWebhookAt: row.lastWebhookAt,
      webhookUrl: metaWebhookUrl(),
      oauthRedirectUrl: metaOAuthRedirectUrl(),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}

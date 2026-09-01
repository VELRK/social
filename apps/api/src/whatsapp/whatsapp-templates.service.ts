import { Injectable } from '@nestjs/common';
import { Prisma, WhatsAppHeaderType, WhatsAppTemplateStatus } from '@prisma/client';
import { createWriteStream } from 'fs';
import { mkdir } from 'fs/promises';
import { join } from 'path';
import { randomUUID } from 'crypto';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EntitlementsService } from '../billing/entitlements.service';
import { AuthUser } from '../auth/auth.types';
import { invalid, notFound } from '../common/http/errors';
import { UPLOAD_ROOT } from '../media/media.service';
import {
  CreateWhatsAppTemplateDto,
  QueryWhatsAppListDto,
  UpdateWhatsAppTemplateDto,
} from './dto/whatsapp.dto';

const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const VIDEO_MIMES = ['video/mp4', 'video/webm', 'video/quicktime'];

@Injectable()
export class WhatsAppTemplatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async list(actor: AuthUser, query: QueryWhatsAppListDto) {
    await this.entitlements.requireFeature(actor.tenantId, 'whatsapp_enabled');
    const where: Prisma.WhatsAppTemplateWhereInput = { tenantId: actor.tenantId, deletedAt: null };
    if (query.search) {
      where.OR = [{ name: { contains: query.search } }, { body: { contains: query.search } }];
    }
    if (query.status) where.status = query.status as WhatsAppTemplateStatus;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.whatsAppTemplate.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.whatsAppTemplate.count({ where }),
    ]);
    return { items: items.map((row) => this.serialize(row)), total, page: query.page, pageSize: query.pageSize };
  }

  async findOne(actor: AuthUser, id: string) {
    await this.entitlements.requireFeature(actor.tenantId, 'whatsapp_enabled');
    const row = await this.prisma.whatsAppTemplate.findFirst({
      where: { id, tenantId: actor.tenantId, deletedAt: null },
    });
    if (!row) notFound('Template not found');
    return this.serialize(row);
  }

  async create(actor: AuthUser, dto: CreateWhatsAppTemplateDto) {
    await this.entitlements.requireFeature(actor.tenantId, 'whatsapp_enabled');
    this.assertHeader(dto.headerType ?? WhatsAppHeaderType.NONE, dto.headerText, dto.headerMediaUrl);
    const name = dto.name.trim();
    const language = (dto.language ?? 'en').trim();
    const exists = await this.prisma.whatsAppTemplate.findFirst({
      where: { tenantId: actor.tenantId, name, language, deletedAt: null },
    });
    if (exists) invalid('A template with this name and language already exists');
    const row = await this.prisma.whatsAppTemplate.create({
      data: {
        tenantId: actor.tenantId,
        name,
        language,
        category: dto.category ?? 'MARKETING',
        headerType: dto.headerType ?? WhatsAppHeaderType.NONE,
        headerText: dto.headerText?.trim() || null,
        headerMediaUrl: dto.headerMediaUrl?.trim() || null,
        body: dto.body.trim(),
        footer: dto.footer?.trim() || null,
        buttons: dto.buttons as Prisma.InputJsonValue | undefined,
        variables: dto.variables as Prisma.InputJsonValue | undefined,
        status: dto.status ?? WhatsAppTemplateStatus.DRAFT,
      },
    });
    await this.audit.record({
      action: 'WHATSAPP_TEMPLATE_CREATED',
      module: 'whatsapp',
      entityType: 'WhatsAppTemplate',
      entityId: row.id,
      tenantId: actor.tenantId,
      newValues: { name, headerType: row.headerType },
    });
    return this.serialize(row);
  }

  async update(actor: AuthUser, id: string, dto: UpdateWhatsAppTemplateDto) {
    await this.entitlements.requireFeature(actor.tenantId, 'whatsapp_enabled');
    const current = await this.prisma.whatsAppTemplate.findFirst({
      where: { id, tenantId: actor.tenantId, deletedAt: null },
    });
    if (!current) notFound('Template not found');
    const headerType = dto.headerType ?? current.headerType;
    const headerText = dto.headerText !== undefined ? dto.headerText : current.headerText;
    const headerMediaUrl = dto.headerMediaUrl !== undefined ? dto.headerMediaUrl : current.headerMediaUrl;
    this.assertHeader(headerType, headerText, headerMediaUrl);
    const row = await this.prisma.whatsAppTemplate.update({
      where: { id },
      data: {
        language: dto.language?.trim() || current.language,
        category: dto.category ?? current.category,
        headerType,
        headerText: headerText?.trim() || null,
        headerMediaUrl: headerMediaUrl?.trim() || null,
        body: dto.body?.trim() || current.body,
        footer: dto.footer !== undefined ? dto.footer.trim() || null : current.footer,
        buttons: dto.buttons !== undefined ? (dto.buttons as Prisma.InputJsonValue) : undefined,
        variables: dto.variables !== undefined ? (dto.variables as Prisma.InputJsonValue) : undefined,
        status: dto.status ?? current.status,
      },
    });
    await this.audit.record({
      action: 'WHATSAPP_TEMPLATE_UPDATED',
      module: 'whatsapp',
      entityType: 'WhatsAppTemplate',
      entityId: row.id,
      tenantId: actor.tenantId,
    });
    return this.serialize(row);
  }

  async remove(actor: AuthUser, id: string) {
    await this.entitlements.requireFeature(actor.tenantId, 'whatsapp_enabled');
    const current = await this.prisma.whatsAppTemplate.findFirst({
      where: { id, tenantId: actor.tenantId, deletedAt: null },
    });
    if (!current) notFound('Template not found');
    await this.prisma.whatsAppTemplate.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit.record({
      action: 'WHATSAPP_TEMPLATE_DELETED',
      module: 'whatsapp',
      entityType: 'WhatsAppTemplate',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return { id };
  }

  async uploadHeader(actor: AuthUser, id: string, file: Express.Multer.File) {
    await this.entitlements.requireFeature(actor.tenantId, 'whatsapp_enabled');
    const current = await this.prisma.whatsAppTemplate.findFirst({
      where: { id, tenantId: actor.tenantId, deletedAt: null },
    });
    if (!current) notFound('Template not found');
    if (!file) invalid('A file is required');
    const headerType = this.headerFromMime(file.mimetype);
    if (!headerType) invalid('Use a JPG, PNG, WebP, GIF, MP4, or WebM file');
    const ext = this.ext(file.originalname, file.mimetype);
    const filename = `${randomUUID()}${ext}`;
    const dir = join(UPLOAD_ROOT, actor.tenantId, 'whatsapp');
    await mkdir(dir, { recursive: true });
    await pipeline(Readable.from(file.buffer), createWriteStream(join(dir, filename)));
    const headerMediaUrl = `/uploads/${actor.tenantId}/whatsapp/${filename}`;
    const row = await this.prisma.whatsAppTemplate.update({
      where: { id },
      data: { headerType, headerMediaUrl },
    });
    await this.audit.record({
      action: 'WHATSAPP_TEMPLATE_MEDIA_UPLOADED',
      module: 'whatsapp',
      entityType: 'WhatsAppTemplate',
      entityId: id,
      tenantId: actor.tenantId,
      newValues: { headerType, headerMediaUrl },
    });
    return this.serialize(row);
  }

  private assertHeader(type: WhatsAppHeaderType, text?: string | null, _mediaUrl?: string | null) {
    if (type === WhatsAppHeaderType.TEXT && !text?.trim()) invalid('Header text is required for a text header');
  }

  private headerFromMime(mime: string) {
    if (IMAGE_MIMES.includes(mime)) return WhatsAppHeaderType.IMAGE;
    if (VIDEO_MIMES.includes(mime)) return WhatsAppHeaderType.VIDEO;
    return null;
  }

  private ext(name: string, mime: string) {
    const fromName = name.includes('.') ? name.slice(name.lastIndexOf('.')).toLowerCase() : '';
    if (['.jpg', '.jpeg', '.png', '.webp', '.gif', '.mp4', '.webm', '.mov'].includes(fromName)) return fromName;
    if (mime === 'image/png') return '.png';
    if (mime === 'image/webp') return '.webp';
    if (mime === 'video/webm') return '.webm';
    if (mime === 'video/mp4') return '.mp4';
    return '.jpg';
  }

  serialize(row: {
    id: string;
    name: string;
    language: string;
    category: string;
    headerType: WhatsAppHeaderType;
    headerText: string | null;
    headerMediaUrl: string | null;
    body: string;
    footer: string | null;
    buttons: Prisma.JsonValue;
    variables: Prisma.JsonValue;
    status: WhatsAppTemplateStatus;
    metaTemplateId: string | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: row.id,
      name: row.name,
      language: row.language,
      category: row.category,
      headerType: row.headerType,
      headerText: row.headerText,
      headerMediaUrl: row.headerMediaUrl,
      body: row.body,
      footer: row.footer,
      buttons: row.buttons,
      variables: row.variables,
      status: row.status,
      metaTemplateId: row.metaTemplateId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}

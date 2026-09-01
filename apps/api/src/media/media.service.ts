import { Injectable } from '@nestjs/common';
import { MediaKind, MediaOwnerType } from '@prisma/client';
import { createWriteStream } from 'fs';
import { mkdir, unlink } from 'fs/promises';
import { join } from 'path';
import { randomUUID } from 'crypto';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth.types';
import { invalid, notFound } from '../common/http/errors';

export const UPLOAD_ROOT = join(process.cwd(), 'uploads');

const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const VIDEO_MIMES = ['video/mp4', 'video/webm', 'video/quicktime'];
const DOC_MIMES = ['application/pdf'];
const IMAGE_MAX = 8 * 1024 * 1024;
const VIDEO_MAX = 50 * 1024 * 1024;

@Injectable()
export class MediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async upload(
    actor: AuthUser,
    file: Express.Multer.File,
    input: { ownerType: MediaOwnerType; ownerId: string; alt?: string; isPrimary?: boolean },
  ) {
    if (!file) invalid('A file is required');
    const kind = this.kindFromMime(file.mimetype);
    if (!kind) invalid('Unsupported file type. Use JPG, PNG, WebP, GIF, MP4, WebM, or PDF.');
    if (kind === MediaKind.IMAGE && file.size > IMAGE_MAX) invalid('Images must be 8 MB or smaller');
    if (kind === MediaKind.VIDEO && file.size > VIDEO_MAX) invalid('Videos must be 50 MB or smaller');
    await this.assertOwner(actor.tenantId, input.ownerType, input.ownerId);

    const ext = this.ext(file.originalname, file.mimetype);
    const filename = `${randomUUID()}${ext}`;
    const dir = join(UPLOAD_ROOT, actor.tenantId);
    await mkdir(dir, { recursive: true });
    const storageKey = `${actor.tenantId}/${filename}`;
    await pipeline(Readable.from(file.buffer), createWriteStream(join(dir, filename)));

    const url = `/uploads/${storageKey}`;
    const row = await this.prisma.$transaction(async (tx) => {
      const makePrimary = kind === MediaKind.IMAGE && (Boolean(input.isPrimary) || !(await this.hasPrimaryImage(tx, actor.tenantId, input)));
      if (makePrimary) {
        await tx.mediaAsset.updateMany({
          where: {
            tenantId: actor.tenantId,
            ownerType: input.ownerType,
            ownerId: input.ownerId,
            kind: MediaKind.IMAGE,
          },
          data: { isPrimary: false },
        });
      }
      const count = await tx.mediaAsset.count({
        where: { tenantId: actor.tenantId, ownerType: input.ownerType, ownerId: input.ownerId },
      });
      return tx.mediaAsset.create({
        data: {
          tenantId: actor.tenantId,
          ownerType: input.ownerType,
          ownerId: input.ownerId,
          kind,
          url,
          storageKey,
          filename: file.originalname,
          mimeType: file.mimetype,
          sizeBytes: file.size,
          alt: input.alt,
          sortOrder: count,
          isPrimary: makePrimary,
        },
      });
    });

    await this.audit.record({
      action: 'MEDIA_UPLOADED',
      module: 'products',
      entityType: 'MediaAsset',
      entityId: row.id,
      tenantId: actor.tenantId,
      newValues: { ownerType: input.ownerType, ownerId: input.ownerId, kind },
    });
    return row;
  }

  async link(
    actor: AuthUser,
    input: { ownerType: MediaOwnerType; ownerId: string; url: string; alt?: string },
  ) {
    let parsed: URL;
    try {
      parsed = new URL(input.url.trim());
    } catch {
      invalid('Enter a valid video URL');
    }
    if (!['http:', 'https:'].includes(parsed.protocol)) invalid('Video URL must start with http or https');
    await this.assertOwner(actor.tenantId, input.ownerType, input.ownerId);
    const storageKey = `external/${randomUUID()}`;
    const count = await this.prisma.mediaAsset.count({
      where: { tenantId: actor.tenantId, ownerType: input.ownerType, ownerId: input.ownerId },
    });
    const row = await this.prisma.mediaAsset.create({
      data: {
        tenantId: actor.tenantId,
        ownerType: input.ownerType,
        ownerId: input.ownerId,
        kind: MediaKind.VIDEO,
        url: parsed.toString(),
        storageKey,
        filename: parsed.hostname,
        mimeType: 'video/url',
        sizeBytes: 0,
        alt: input.alt,
        sortOrder: count,
        isPrimary: false,
      },
    });
    await this.audit.record({
      action: 'MEDIA_LINKED',
      module: 'products',
      entityType: 'MediaAsset',
      entityId: row.id,
      tenantId: actor.tenantId,
      newValues: { url: row.url },
    });
    return row;
  }

  async list(actor: AuthUser, ownerType: MediaOwnerType, ownerId: string) {
    return this.prisma.mediaAsset.findMany({
      where: { tenantId: actor.tenantId, ownerType, ownerId },
      orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
    });
  }

  async remove(actor: AuthUser, id: string) {
    const row = await this.prisma.mediaAsset.findFirst({
      where: { id, tenantId: actor.tenantId },
    });
    if (!row) notFound('Media not found');
    await this.prisma.$transaction(async (tx) => {
      await tx.mediaAsset.delete({ where: { id } });
      if (row.isPrimary && row.kind === MediaKind.IMAGE) {
        const next = await tx.mediaAsset.findFirst({
          where: {
            tenantId: actor.tenantId,
            ownerType: row.ownerType,
            ownerId: row.ownerId,
            kind: MediaKind.IMAGE,
          },
          orderBy: { sortOrder: 'asc' },
        });
        if (next) {
          await tx.mediaAsset.update({ where: { id: next.id }, data: { isPrimary: true } });
        }
      }
    });
    if (!row.storageKey.startsWith('external/')) {
      await unlink(join(UPLOAD_ROOT, row.storageKey)).catch(() => undefined);
    }
    await this.audit.record({
      action: 'MEDIA_DELETED',
      module: 'products',
      entityType: 'MediaAsset',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return { id };
  }

  async setPrimary(actor: AuthUser, id: string) {
    const row = await this.prisma.mediaAsset.findFirst({
      where: { id, tenantId: actor.tenantId },
    });
    if (!row) notFound('Media not found');
    if (row.kind !== MediaKind.IMAGE) invalid('Only images can be the main product photo');
    await this.prisma.$transaction([
      this.prisma.mediaAsset.updateMany({
        where: {
          tenantId: actor.tenantId,
          ownerType: row.ownerType,
          ownerId: row.ownerId,
          kind: MediaKind.IMAGE,
        },
        data: { isPrimary: false },
      }),
      this.prisma.mediaAsset.update({ where: { id }, data: { isPrimary: true } }),
    ]);
    return this.prisma.mediaAsset.findFirstOrThrow({ where: { id, tenantId: actor.tenantId } });
  }

  private kindFromMime(mime: string): MediaKind | null {
    if (IMAGE_MIMES.includes(mime)) return MediaKind.IMAGE;
    if (VIDEO_MIMES.includes(mime)) return MediaKind.VIDEO;
    if (DOC_MIMES.includes(mime)) return MediaKind.DOCUMENT;
    return null;
  }

  private async hasPrimaryImage(
    tx: { mediaAsset: { findFirst: (args: object) => Promise<{ id: string } | null> } },
    tenantId: string,
    input: { ownerType: MediaOwnerType; ownerId: string },
  ) {
    return tx.mediaAsset.findFirst({
      where: {
        tenantId,
        ownerType: input.ownerType,
        ownerId: input.ownerId,
        kind: MediaKind.IMAGE,
        isPrimary: true,
      },
    });
  }

  private ext(name: string, mime: string) {
    const fromName = name.includes('.') ? name.slice(name.lastIndexOf('.')).toLowerCase() : '';
    if (['.jpg', '.jpeg', '.png', '.webp', '.gif', '.pdf', '.mp4', '.webm', '.mov'].includes(fromName)) return fromName;
    if (mime === 'image/png') return '.png';
    if (mime === 'image/webp') return '.webp';
    if (mime === 'image/gif') return '.gif';
    if (mime === 'application/pdf') return '.pdf';
    if (mime === 'video/webm') return '.webm';
    if (mime === 'video/quicktime') return '.mov';
    if (mime === 'video/mp4') return '.mp4';
    return '.jpg';
  }

  private async assertOwner(tenantId: string, ownerType: MediaOwnerType, ownerId: string) {
    if (ownerType === 'PRODUCT') {
      const row = await this.prisma.product.findFirst({ where: { id: ownerId, tenantId, deletedAt: null } });
      if (!row) notFound('Product not found');
      return;
    }
    if (ownerType === 'VARIANT') {
      const row = await this.prisma.productVariant.findFirst({
        where: { id: ownerId, tenantId, deletedAt: null },
      });
      if (!row) notFound('Variant not found');
      return;
    }
    if (ownerType === 'CATEGORY') {
      const row = await this.prisma.category.findFirst({ where: { id: ownerId, tenantId, deletedAt: null } });
      if (!row) notFound('Category not found');
      return;
    }
    const row = await this.prisma.brand.findFirst({ where: { id: ownerId, tenantId, deletedAt: null } });
    if (!row) notFound('Brand not found');
  }
}

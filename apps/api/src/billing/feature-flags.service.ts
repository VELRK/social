import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth.types';
import { UpsertFeatureFlagDto } from './dto/billing.dto';
import { FEATURE_FLAG_CODES, FEATURE_FLAG_LABELS } from './feature-flags';
import { EntitlementsService } from './entitlements.service';
import { invalid } from '../common/http/errors';

@Injectable()
export class FeatureFlagsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async list(actor: AuthUser) {
    if (actor.isPlatformTenant) {
      const tenants = await this.prisma.tenant.findMany({
        where: { deletedAt: null, isPlatform: false },
        select: { id: true, name: true, slug: true, featureFlags: true },
        orderBy: { name: 'asc' },
      });
      return tenants.map((tenant) => ({
        tenantId: tenant.id,
        name: tenant.name,
        slug: tenant.slug,
        flags: this.mergeFlags(tenant.featureFlags),
      }));
    }
    const rows = await this.prisma.featureFlag.findMany({ where: { tenantId: actor.tenantId } });
    return [{ tenantId: actor.tenantId, flags: this.mergeFlags(rows) }];
  }

  async catalog() {
    return FEATURE_FLAG_CODES.map((code) => ({ code, label: FEATURE_FLAG_LABELS[code] }));
  }

  async upsert(actor: AuthUser, dto: UpsertFeatureFlagDto) {
    if (!actor.isPlatformTenant) invalid('Only the platform can change feature flags');
    if (!FEATURE_FLAG_CODES.includes(dto.code as (typeof FEATURE_FLAG_CODES)[number])) {
      invalid('Unknown feature flag');
    }
    const tenantId = actor.isPlatformTenant ? dto.tenantId : actor.tenantId;
    if (!tenantId) invalid('Business is required');
    const tenant = await this.prisma.tenant.findFirst({ where: { id: tenantId, deletedAt: null } });
    if (!tenant) invalid('Business not found');
    if (tenant.isPlatform) invalid('Platform tenant does not use feature flags');
    const row = await this.prisma.featureFlag.upsert({
      where: { tenantId_code: { tenantId, code: dto.code } },
      update: { enabled: dto.enabled },
      create: { tenantId, code: dto.code, enabled: dto.enabled },
    });
    await this.audit.record({
      action: 'FEATURE_FLAG_UPDATED',
      module: 'feature_flags',
      entityType: 'FeatureFlag',
      entityId: row.id,
      tenantId: actor.tenantId,
      newValues: { tenantId, code: dto.code, enabled: dto.enabled },
    });
    return row;
  }

  async snapshot(actor: AuthUser) {
    return this.entitlements.snapshot(actor.tenantId);
  }

  private mergeFlags(rows: { code: string; enabled: boolean }[]) {
    const map = new Map(rows.map((r) => [r.code, r.enabled]));
    return FEATURE_FLAG_CODES.map((code) => ({
      code,
      label: FEATURE_FLAG_LABELS[code],
      enabled: map.get(code) ?? false,
    }));
  }
}

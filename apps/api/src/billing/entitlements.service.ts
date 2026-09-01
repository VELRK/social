import { Injectable } from '@nestjs/common';
import { MembershipStatus, SubscriptionStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { invalid } from '../common/http/errors';
import { FEATURE_FLAG_CODES, type FeatureFlagCode, type LimitKey } from './feature-flags';

@Injectable()
export class EntitlementsService {
  constructor(private readonly prisma: PrismaService) {}

  async assertLimit(tenantId: string, key: LimitKey) {
    const entitled = await this.resolve(tenantId);
    if (!entitled) invalid('This business has no active subscription');
    const max =
      key === 'users' ? entitled.plan.maxUsers : key === 'products' ? entitled.plan.maxProducts : entitled.plan.maxOrders;
    if (max == null) return;
    const used = await this.used(tenantId, key);
    if (used >= max) invalid(`Plan limit reached for ${key} (${max})`);
  }

  async requireFeature(tenantId: string, code: FeatureFlagCode) {
    const enabled = await this.isFeatureEnabled(tenantId, code);
    if (!enabled) invalid(`Feature is not enabled on this plan: ${code}`);
  }

  async isFeatureEnabled(tenantId: string, code: FeatureFlagCode) {
    const tenant = await this.prisma.tenant.findFirst({ where: { id: tenantId, deletedAt: null } });
    if (!tenant) return false;
    if (tenant.isPlatform) return true;
    const override = await this.prisma.featureFlag.findUnique({
      where: { tenantId_code: { tenantId, code } },
    });
    if (override) return override.enabled;
    const sub = await this.activeSubscription(tenantId);
    if (!sub) return false;
    const feature = sub.plan.features.find((f) => f.code === code);
    return feature?.enabled ?? false;
  }

  async snapshot(tenantId: string) {
    const tenant = await this.prisma.tenant.findFirst({ where: { id: tenantId, deletedAt: null } });
    if (!tenant) invalid('Business not found');
    if (tenant.isPlatform) {
      return {
        platform: true,
        entitled: true,
        plan: null,
        status: 'ACTIVE' as const,
        limits: { users: null, products: null, orders: null },
        usage: { users: 0, products: 0, orders: 0 },
        flags: Object.fromEntries(FEATURE_FLAG_CODES.map((code) => [code, true])),
      };
    }
    const sub = await this.activeSubscription(tenantId);
    const usage = {
      users: await this.used(tenantId, 'users'),
      products: await this.used(tenantId, 'products'),
      orders: await this.used(tenantId, 'orders'),
    };
    const flags: Record<string, boolean> = {};
    for (const code of FEATURE_FLAG_CODES) {
      flags[code] = await this.isFeatureEnabled(tenantId, code);
    }
    return {
      platform: false,
      entitled: Boolean(sub),
      plan: sub
        ? {
            id: sub.plan.id,
            code: sub.plan.code,
            name: sub.plan.name,
            status: sub.status,
            currentPeriodEnd: sub.currentPeriodEnd,
            trialEndsAt: sub.trialEndsAt,
          }
        : null,
      status: sub?.status ?? 'NONE',
      limits: {
        users: sub?.plan.maxUsers ?? null,
        products: sub?.plan.maxProducts ?? null,
        orders: sub?.plan.maxOrders ?? null,
      },
      usage,
      flags,
    };
  }

  private async resolve(tenantId: string) {
    const tenant = await this.prisma.tenant.findFirst({ where: { id: tenantId, deletedAt: null } });
    if (!tenant) return null;
    if (tenant.isPlatform) {
      return {
        plan: { maxUsers: null as number | null, maxProducts: null, maxOrders: null, features: [] as { code: string; enabled: boolean }[] },
      };
    }
    return this.activeSubscription(tenantId);
  }

  private activeSubscription(tenantId: string) {
    return this.prisma.subscription.findFirst({
      where: {
        tenantId,
        status: { in: [SubscriptionStatus.TRIALING, SubscriptionStatus.ACTIVE] },
        currentPeriodEnd: { gte: new Date() },
      },
      include: { plan: { include: { features: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  private async used(tenantId: string, key: LimitKey) {
    if (key === 'users') {
      return this.prisma.userTenant.count({
        where: { tenantId, status: MembershipStatus.ACTIVE, user: { deletedAt: null } },
      });
    }
    if (key === 'products') {
      return this.prisma.product.count({ where: { tenantId, deletedAt: null } });
    }
    return this.prisma.order.count({ where: { tenantId } });
  }
}

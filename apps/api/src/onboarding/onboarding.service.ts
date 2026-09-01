import { Injectable } from '@nestjs/common';
import { MembershipStatus, UserStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { TenantsService } from '../tenants/tenants.service';
import { SubscriptionsService } from '../billing/subscriptions.service';
import { EntitlementsService } from '../billing/entitlements.service';
import { AuthUser } from '../auth/auth.types';
import { ConfigureStoreDto, RegisterBusinessDto } from './dto/onboarding.dto';
import { conflict, invalid } from '../common/http/errors';

@Injectable()
export class OnboardingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
    private readonly tenants: TenantsService,
    private readonly subscriptions: SubscriptionsService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async register(dto: RegisterBusinessDto, meta: { ip?: string; userAgent?: string }) {
    const email = dto.email.trim().toLowerCase();
    const existingUser = await this.prisma.user.findUnique({ where: { email } });
    if (existingUser && !existingUser.deletedAt) conflict('An account already exists for this email');
    const slugTaken = await this.prisma.tenant.findUnique({ where: { slug: dto.slug.toLowerCase() } });
    if (slugTaken) conflict('Business slug already exists');
    const plan = await this.prisma.plan.findFirst({
      where: {
        code: (dto.planCode ?? 'STARTER').trim().toUpperCase(),
        deletedAt: null,
        isActive: true,
        isPublic: true,
      },
    });
    if (!plan) invalid('Selected plan is not available');

    const tenant = await this.tenants.provision({
      name: dto.businessName,
      slug: dto.slug,
      email,
      phone: dto.phone,
    });
    const passwordHash = await argon2.hash(dto.password);
    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        phone: dto.phone,
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
      },
    });
    await this.prisma.userTenant.create({
      data: {
        userId: user.id,
        tenantId: tenant.id,
        status: MembershipStatus.ACTIVE,
        isOwner: true,
      },
    });
    const ownerRole = await this.prisma.role.findFirst({
      where: { tenantId: tenant.id, code: 'BUSINESS_OWNER', deletedAt: null },
    });
    if (ownerRole) {
      await this.prisma.userRole.create({
        data: { userId: user.id, roleId: ownerRole.id, tenantId: tenant.id },
      });
    }
    await this.subscriptions.startForTenant(tenant.id, plan.id, true);
    await this.prisma.setting.upsert({
      where: { tenantId_groupKey_key: { tenantId: tenant.id, groupKey: 'onboarding', key: 'status' } },
      update: { value: { startedAt: new Date().toISOString() } },
      create: { tenantId: tenant.id, groupKey: 'onboarding', key: 'status', value: { startedAt: new Date().toISOString() } },
    });
    await this.audit.record({
      action: 'BUSINESS_ONBOARDED',
      module: 'onboarding',
      entityType: 'Tenant',
      entityId: tenant.id,
      tenantId: tenant.id,
      newValues: { slug: tenant.slug, plan: plan.code },
    });
    return this.auth.establishSession(user.id, tenant.id, meta);
  }

  async status(actor: AuthUser) {
    if (actor.isPlatformTenant) {
      return { kind: 'platform' as const, steps: [], complete: true };
    }
    const [categories, products, entitlements, store] = await Promise.all([
      this.prisma.category.count({ where: { tenantId: actor.tenantId, deletedAt: null } }),
      this.prisma.product.count({ where: { tenantId: actor.tenantId, deletedAt: null } }),
      this.entitlements.snapshot(actor.tenantId),
      this.prisma.setting.findUnique({
        where: { tenantId_groupKey_key: { tenantId: actor.tenantId, groupKey: 'onboarding', key: 'store' } },
      }),
    ]);
    const tenant = await this.prisma.tenant.findFirstOrThrow({ where: { id: actor.tenantId } });
    const storeConfigured = Boolean(store) || Boolean(tenant.legalName);
    const steps = [
      { key: 'account', label: 'Create account', done: true },
      { key: 'business', label: 'Create business', done: true },
      { key: 'plan', label: 'Choose plan', done: Boolean(entitlements.entitled) },
      { key: 'store', label: 'Configure store', done: storeConfigured },
      { key: 'categories', label: 'Add categories', done: categories > 0 },
      { key: 'products', label: 'Add products', done: products > 0 },
    ];
    return {
      kind: 'business' as const,
      steps,
      complete: steps.every((s) => s.done),
      entitlements,
      store: { timezone: tenant.timezone, currency: tenant.currency, legalName: tenant.legalName, phone: tenant.phone },
    };
  }

  async configureStore(actor: AuthUser, dto: ConfigureStoreDto) {
    if (actor.isPlatformTenant) invalid('Platform tenant does not use store onboarding');
    const tenant = await this.prisma.tenant.update({
      where: { id: actor.tenantId },
      data: {
        timezone: dto.timezone,
        currency: dto.currency,
        legalName: dto.legalName,
        phone: dto.phone,
      },
    });
    await this.prisma.setting.upsert({
      where: { tenantId_groupKey_key: { tenantId: actor.tenantId, groupKey: 'onboarding', key: 'store' } },
      update: { value: dto as object },
      create: { tenantId: actor.tenantId, groupKey: 'onboarding', key: 'store', value: dto as object },
    });
    await this.audit.record({
      action: 'ONBOARDING_STORE_CONFIGURED',
      module: 'onboarding',
      entityType: 'Tenant',
      entityId: actor.tenantId,
      tenantId: actor.tenantId,
    });
    return tenant;
  }
}

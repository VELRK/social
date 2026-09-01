import { InvoiceStatus, PrismaClient, RoleScope, UserStatus, MembershipStatus, SubscriptionStatus, TenantStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import { FEATURE_FLAG_CODES } from '../src/billing/feature-flags';
import { syncModuleCatalog } from '../src/rbac/sync-catalog';
import { seedDemoCatalog } from './seed-demo-catalog';

const prisma = new PrismaClient();

async function main() {
  const ownerEmail = process.env.SEED_OWNER_EMAIL ?? 'owner@ecomm.local';
  const ownerPassword = process.env.SEED_OWNER_PASSWORD ?? 'ChangeMe!Owner1';
  const demoEmail = process.env.SEED_DEMO_EMAIL ?? 'owner@demo.local';
  const demoPassword = process.env.SEED_DEMO_PASSWORD ?? 'ChangeMe!Demo1';

  const platform = await prisma.tenant.upsert({
    where: { slug: 'platform' },
    update: { name: 'Ecomm Platform', isPlatform: true, status: TenantStatus.ACTIVE },
    create: {
      name: 'Ecomm Platform',
      slug: 'platform',
      legalName: 'Ecomm SaaS',
      email: ownerEmail,
      status: TenantStatus.ACTIVE,
      isPlatform: true,
      timezone: 'Asia/Kolkata',
      currency: 'INR',
    },
  });

  const demo = await prisma.tenant.upsert({
    where: { slug: 'demo' },
    update: { name: 'Demo Store', status: TenantStatus.ACTIVE },
    create: {
      name: 'Demo Store',
      slug: 'demo',
      legalName: 'Demo Store Pvt Ltd',
      email: demoEmail,
      status: TenantStatus.ACTIVE,
      isPlatform: false,
      subdomain: 'demo',
      timezone: 'Asia/Kolkata',
      currency: 'INR',
    },
  });

  await syncModuleCatalog(prisma);

  const allPermissions = await prisma.permission.findMany({
    include: { module: true },
  });

  const platformPerms = allPermissions.filter(
    (p) => p.module.scope === 'PLATFORM' || p.module.scope === 'BOTH',
  );
  const tenantPerms = allPermissions.filter((p) => {
    const [mod, action] = p.code.split('.');
    if (mod === 'plans') return false;
    if (mod === 'subscriptions' && action !== 'view') return false;
    if (mod === 'billing' && action !== 'view') return false;
    if (mod === 'feature_flags' && action !== 'view') return false;
    return p.module.scope === 'TENANT' || p.module.scope === 'BOTH';
  });
  const staffPerms = allPermissions.filter((p) =>
    ['dashboard.view', 'users.view', 'roles.view'].includes(p.code),
  );
  const businessAdminPerms = tenantPerms.filter(
    (p) => !['roles.delete', 'users.delete'].includes(p.code),
  );

  async function upsertRole(
    tenantId: string,
    code: string,
    name: string,
    scope: RoleScope,
    permissions: { id: string }[],
  ) {
    const role = await prisma.role.upsert({
      where: { tenantId_code: { tenantId, code } },
      update: { name, isSystem: true, isActive: true, scope },
      create: {
        tenantId,
        code,
        name,
        scope,
        isSystem: true,
        isActive: true,
        description: `System role ${name}`,
      },
    });

    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    if (permissions.length) {
      await prisma.rolePermission.createMany({
        data: permissions.map((p) => ({ roleId: role.id, permissionId: p.id })),
      });
    }
    return role;
  }

  const saasOwnerRole = await upsertRole(
    platform.id,
    'SAAS_OWNER',
    'SaaS Owner',
    'PLATFORM',
    allPermissions,
  );
  await upsertRole(platform.id, 'SUPER_ADMIN', 'Super Admin', 'PLATFORM', platformPerms);
  await upsertRole(demo.id, 'BUSINESS_OWNER', 'Business Owner', 'TENANT', tenantPerms);
  await upsertRole(demo.id, 'BUSINESS_ADMIN', 'Business Admin', 'TENANT', businessAdminPerms);
  await upsertRole(demo.id, 'STAFF', 'Staff', 'TENANT', staffPerms);

  const ownerHash = await argon2.hash(ownerPassword);
  const demoHash = await argon2.hash(demoPassword);

  const owner = await prisma.user.upsert({
    where: { email: ownerEmail },
    update: {
      passwordHash: ownerHash,
      status: UserStatus.ACTIVE,
      isPlatformUser: true,
      firstName: 'SaaS',
      lastName: 'Owner',
    },
    create: {
      email: ownerEmail,
      passwordHash: ownerHash,
      firstName: 'SaaS',
      lastName: 'Owner',
      status: UserStatus.ACTIVE,
      isPlatformUser: true,
      emailVerifiedAt: new Date(),
    },
  });

  const demoOwner = await prisma.user.upsert({
    where: { email: demoEmail },
    update: {
      passwordHash: demoHash,
      status: UserStatus.ACTIVE,
      firstName: 'Demo',
      lastName: 'Owner',
    },
    create: {
      email: demoEmail,
      passwordHash: demoHash,
      firstName: 'Demo',
      lastName: 'Owner',
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
    },
  });

  await prisma.userTenant.upsert({
    where: { userId_tenantId: { userId: owner.id, tenantId: platform.id } },
    update: { status: MembershipStatus.ACTIVE, isOwner: true },
    create: {
      userId: owner.id,
      tenantId: platform.id,
      status: MembershipStatus.ACTIVE,
      isOwner: true,
    },
  });

  await prisma.userTenant.upsert({
    where: { userId_tenantId: { userId: demoOwner.id, tenantId: demo.id } },
    update: { status: MembershipStatus.ACTIVE, isOwner: true },
    create: {
      userId: demoOwner.id,
      tenantId: demo.id,
      status: MembershipStatus.ACTIVE,
      isOwner: true,
    },
  });

  await prisma.userRole.deleteMany({
    where: {
      OR: [
        { userId: owner.id, tenantId: platform.id },
        { userId: demoOwner.id, tenantId: demo.id },
      ],
    },
  });

  await prisma.userRole.create({
    data: { userId: owner.id, roleId: saasOwnerRole.id, tenantId: platform.id },
  });

  const demoOwnerRole = await prisma.role.findUniqueOrThrow({
    where: { tenantId_code: { tenantId: demo.id, code: 'BUSINESS_OWNER' } },
  });

  await prisma.userRole.create({
    data: { userId: demoOwner.id, roleId: demoOwnerRole.id, tenantId: demo.id },
  });

  await prisma.setting.upsert({
    where: {
      tenantId_groupKey_key: { tenantId: platform.id, groupKey: 'platform', key: 'name' },
    },
    update: { value: 'Ecomm' },
    create: { tenantId: platform.id, groupKey: 'platform', key: 'name', value: 'Ecomm' },
  });

    await prisma.setting.upsert({
      where: {
        tenantId_groupKey_key: { tenantId: demo.id, groupKey: 'store', key: 'currency' },
      },
      update: { value: 'INR' },
      create: { tenantId: demo.id, groupKey: 'store', key: 'currency', value: 'INR' },
    });

    await seedDemoCatalog(prisma, demo.id);
    await seedBilling(demo.id);
    await seedWhatsApp(demo.id);

    console.log('Seed complete');
  console.log(`  SaaS Owner: ${ownerEmail}`);
  console.log(`  Demo Owner: ${demoEmail} (tenant slug: demo)`);
}
async function seedBilling(demoTenantId: string) {
  const flagSets: Record<string, { code: string; enabled: boolean }[]> = {
    STARTER: FEATURE_FLAG_CODES.map((code) => ({ code, enabled: false })),
    GROWTH: FEATURE_FLAG_CODES.map((code) => ({
      code,
      enabled: code === 'whatsapp_enabled' || code === 'multi_warehouse_enabled',
    })),
    SCALE: FEATURE_FLAG_CODES.map((code) => ({ code, enabled: true })),
  };

  async function upsertPlan(data: {
    code: string;
    name: string;
    description: string;
    price: number;
    maxUsers: number | null;
    maxProducts: number | null;
    maxOrders: number | null;
    sortOrder: number;
  }) {
    const plan = await prisma.plan.upsert({
      where: { code: data.code },
      update: {
        name: data.name,
        description: data.description,
        price: data.price,
        interval: 'MONTHLY',
        currency: 'INR',
        trialDays: 14,
        maxUsers: data.maxUsers,
        maxProducts: data.maxProducts,
        maxOrders: data.maxOrders,
        isActive: true,
        isPublic: true,
        sortOrder: data.sortOrder,
        deletedAt: null,
      },
      create: {
        code: data.code,
        name: data.name,
        description: data.description,
        price: data.price,
        interval: 'MONTHLY',
        currency: 'INR',
        trialDays: 14,
        maxUsers: data.maxUsers,
        maxProducts: data.maxProducts,
        maxOrders: data.maxOrders,
        isActive: true,
        isPublic: true,
        sortOrder: data.sortOrder,
      },
    });
    await prisma.planFeature.deleteMany({ where: { planId: plan.id } });
    await prisma.planFeature.createMany({
      data: flagSets[data.code].map((f) => ({ planId: plan.id, code: f.code, enabled: f.enabled })),
    });
    return plan;
  }

  await upsertPlan({
    code: 'STARTER',
    name: 'Starter',
    description: 'For a single store getting started. Limited users and catalog.',
    price: 499,
    maxUsers: 3,
    maxProducts: 50,
    maxOrders: 100,
    sortOrder: 1,
  });
  const growth = await upsertPlan({
    code: 'GROWTH',
    name: 'Growth',
    description: 'Extra users, catalog, WhatsApp, and multiple warehouses.',
    price: 2999,
    maxUsers: 10,
    maxProducts: 500,
    maxOrders: 2000,
    sortOrder: 2,
  });
  await upsertPlan({
    code: 'SCALE',
    name: 'Scale',
    description: 'Unlimited usage with every feature flag enabled.',
    price: 9999,
    maxUsers: null,
    maxProducts: null,
    maxOrders: null,
    sortOrder: 3,
  });

  const active = await prisma.subscription.findFirst({
    where: { tenantId: demoTenantId, status: { in: [SubscriptionStatus.TRIALING, SubscriptionStatus.ACTIVE] } },
  });
  let subscriptionId = active?.id;
  if (!active) {
    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setMonth(periodEnd.getMonth() + 1);
    const sub = await prisma.subscription.create({
      data: {
        tenantId: demoTenantId,
        planId: growth.id,
        status: SubscriptionStatus.ACTIVE,
        startsAt: now,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
      },
    });
    subscriptionId = sub.id;
  } else if (active.planId !== growth.id) {
    await prisma.subscription.update({
      where: { id: active.id },
      data: { planId: growth.id, status: SubscriptionStatus.ACTIVE },
    });
  }

  for (const feature of flagSets.GROWTH) {
    await prisma.featureFlag.upsert({
      where: { tenantId_code: { tenantId: demoTenantId, code: feature.code } },
      update: { enabled: feature.enabled },
      create: { tenantId: demoTenantId, code: feature.code, enabled: feature.enabled },
    });
  }

  if (subscriptionId) {
    await prisma.subscriptionInvoice.upsert({
      where: { tenantId_invoiceNumber: { tenantId: demoTenantId, invoiceNumber: 'INV-DEMO-001' } },
      update: { amount: 2999, status: InvoiceStatus.PAID, paidAt: new Date() },
      create: {
        tenantId: demoTenantId,
        subscriptionId,
        invoiceNumber: 'INV-DEMO-001',
        amount: 2999,
        currency: 'INR',
        status: InvoiceStatus.PAID,
        dueAt: new Date(),
        paidAt: new Date(),
        note: 'Seeded paid invoice',
      },
    });
  }
}

async function seedWhatsApp(demoTenantId: string) {
  await prisma.whatsAppAccount.upsert({
    where: { tenantId: demoTenantId },
    update: {},
    create: {
      tenantId: demoTenantId,
      businessDisplayName: 'Demo Store',
      verifyToken: 'demo-meta-verify',
    },
  });
  await prisma.whatsAppTemplate.upsert({
    where: {
      tenantId_name_language: { tenantId: demoTenantId, name: 'welcome_offer', language: 'en' },
    },
    update: {},
    create: {
      tenantId: demoTenantId,
      name: 'welcome_offer',
      language: 'en',
      category: 'MARKETING',
      headerType: 'IMAGE',
      headerMediaUrl: 'https://picsum.photos/seed/wa/800/400',
      body: 'Hi {{1}}, tap below to shop our latest products.',
      footer: 'Demo Store',
      status: 'APPROVED',
    },
  });
  await prisma.whatsAppTemplate.upsert({
    where: {
      tenantId_name_language: { tenantId: demoTenantId, name: 'product_video', language: 'en' },
    },
    update: {},
    create: {
      tenantId: demoTenantId,
      name: 'product_video',
      language: 'en',
      category: 'MARKETING',
      headerType: 'VIDEO',
      headerMediaUrl: 'https://www.w3schools.com/html/mov_bbb.mp4',
      body: 'Watch this product video and reply YES to get a payment link.',
      footer: 'Demo Store',
      status: 'APPROVED',
    },
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

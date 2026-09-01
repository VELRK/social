import { Injectable } from '@nestjs/common';
import { MembershipStatus, OrderStatus, PaymentStatus, Prisma, TenantStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../auth/auth.types';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async summary(actor: AuthUser) {
    if (actor.isPlatformTenant) {
      const [businesses, activeBusinesses, users, subscriptions, paidInvoices, recentAudit] = await Promise.all([
        this.prisma.tenant.count({ where: { deletedAt: null, isPlatform: false } }),
        this.prisma.tenant.count({
          where: { deletedAt: null, isPlatform: false, status: TenantStatus.ACTIVE },
        }),
        this.prisma.user.count({ where: { deletedAt: null } }),
        this.prisma.subscription.count({
          where: { status: { in: ['TRIALING', 'ACTIVE'] } },
        }),
        this.prisma.subscriptionInvoice.aggregate({
          where: { status: 'PAID' },
          _sum: { amount: true },
        }),
        this.prisma.auditLog.findMany({
          orderBy: { createdAt: 'desc' },
          take: 8,
          include: { user: { select: { email: true, firstName: true, lastName: true } } },
        }),
      ]);
      return {
        kind: 'platform' as const,
        cards: [
          { key: 'businesses', label: 'Total businesses', value: businesses },
          { key: 'activeBusinesses', label: 'Active businesses', value: activeBusinesses },
          { key: 'users', label: 'Platform users', value: users },
          { key: 'subscriptions', label: 'Active subscriptions', value: subscriptions },
          {
            key: 'revenue',
            label: 'Billed (paid)',
            value: Number(paidInvoices._sum.amount ?? 0),
          },
        ],
        recentAudit,
        recentOrders: [] as Array<Record<string, unknown>>,
        topProducts: [] as Array<Record<string, unknown>>,
        salesSeries: [] as Array<{ day: string; revenue: number; orders: number }>,
        orderStatus: [] as Array<{ status: string; count: number }>,
      };
    }

    const tenantId = actor.tenantId;
    const can = (code: string) => actor.permissions.includes(code);
    const [users, roles, products, stocks, orders, pendingOrders, revenue, customers, recentAudit, recentOrders, topProducts, salesSeriesRaw, orderStatus] =
      await Promise.all([
        can('users.view')
          ? this.prisma.user.count({
              where: {
                deletedAt: null,
                memberships: { some: { tenantId, status: MembershipStatus.ACTIVE } },
              },
            })
          : null,
        can('roles.view')
          ? this.prisma.role.count({ where: { tenantId, deletedAt: null, isActive: true } })
          : null,
        can('products.view')
          ? this.prisma.product.count({ where: { tenantId, deletedAt: null } })
          : null,
        can('inventory.view')
          ? this.prisma.stock.findMany({
              where: { tenantId },
              select: { quantity: true, reserved: true, lowStockThreshold: true },
            })
          : Promise.resolve([] as { quantity: number; reserved: number; lowStockThreshold: number }[]),
        can('orders.view') ? this.prisma.order.count({ where: { tenantId } }) : null,
        can('orders.view')
          ? this.prisma.order.count({ where: { tenantId, orderStatus: OrderStatus.PENDING } })
          : null,
        can('orders.view')
          ? this.prisma.order.aggregate({
              where: {
                tenantId,
                orderStatus: { not: OrderStatus.CANCELLED },
                paymentStatus: { in: [PaymentStatus.PAID, PaymentStatus.PARTIALLY_REFUNDED] },
              },
              _sum: { total: true },
            })
          : Promise.resolve({ _sum: { total: null } }),
        can('customers.view')
          ? this.prisma.customer.count({ where: { tenantId, deletedAt: null } })
          : null,
        can('audit.view')
          ? this.prisma.auditLog.findMany({
              where: { tenantId },
              orderBy: { createdAt: 'desc' },
              take: 8,
              include: { user: { select: { email: true, firstName: true, lastName: true } } },
            })
          : [],
        can('orders.view')
          ? this.prisma.order.findMany({
              where: { tenantId },
              orderBy: { createdAt: 'desc' },
              take: 6,
              select: {
                id: true,
                orderNumber: true,
                total: true,
                orderStatus: true,
                paymentStatus: true,
                createdAt: true,
                customer: { select: { name: true } },
              },
            })
          : Promise.resolve(
              [] as Array<{
                id: string;
                orderNumber: string;
                total: unknown;
                orderStatus: string;
                paymentStatus: string;
                createdAt: Date;
                customer: { name: string };
              }>,
            ),
        can('orders.view')
          ? this.prisma.orderItem.groupBy({
              by: ['productId', 'productName'],
              where: {
                tenantId,
                order: { tenantId, orderStatus: { not: OrderStatus.CANCELLED } },
              },
              _sum: { quantity: true, total: true },
              orderBy: { _sum: { total: 'desc' } },
              take: 5,
            })
          : Promise.resolve(
              [] as Array<{
                productId: string;
                productName: string;
                _sum: { quantity: number | null; total: unknown };
              }>,
            ),
        can('orders.view')
          ? this.prisma.$queryRaw<Array<{ day: Date; revenue: Prisma.Decimal; orders: bigint }>>(Prisma.sql`
              SELECT DATE(created_at) AS day,
                     COALESCE(SUM(total), 0) AS revenue,
                     COUNT(*) AS orders
              FROM orders
              WHERE tenant_id = ${tenantId}
                AND created_at >= DATE_SUB(CURDATE(), INTERVAL 13 DAY)
                AND order_status <> 'CANCELLED'
                AND payment_status IN ('PAID', 'PARTIALLY_REFUNDED')
              GROUP BY DATE(created_at)
              ORDER BY day ASC
            `)
          : Promise.resolve([] as Array<{ day: Date; revenue: Prisma.Decimal; orders: bigint }>),
        can('orders.view')
          ? this.prisma.order.groupBy({
              by: ['orderStatus'],
              where: { tenantId },
              _count: { _all: true },
            })
          : Promise.resolve([] as Array<{ orderStatus: OrderStatus; _count: { _all: number } }>),
      ]);

    const lowStock = stocks.filter((row) => row.quantity - (row.reserved ?? 0) <= row.lowStockThreshold).length;

    const cards = [
      can('orders.view')
        ? { key: 'revenue', label: 'Paid revenue', value: Number(revenue._sum.total ?? 0) }
        : null,
      can('orders.view') ? { key: 'pendingOrders', label: 'Pending orders', value: pendingOrders ?? 0 } : null,
      can('users.view') ? { key: 'users', label: 'Users', value: users ?? 0 } : null,
      can('roles.view') ? { key: 'roles', label: 'Roles', value: roles ?? 0 } : null,
      can('products.view') ? { key: 'products', label: 'Products', value: products ?? 0 } : null,
      can('inventory.view') ? { key: 'lowStock', label: 'Low stock', value: lowStock } : null,
      can('orders.view') ? { key: 'orders', label: 'Orders', value: orders ?? 0 } : null,
      can('customers.view') ? { key: 'customers', label: 'Customers', value: customers ?? 0 } : null,
    ].filter(Boolean);

    return {
      kind: 'business' as const,
      cards,
      recentAudit,
      recentOrders: recentOrders.map((row) => ({
        ...row,
        total: Number(row.total),
      })),
      topProducts: topProducts.map((row) => ({
        productId: row.productId,
        name: row.productName,
        quantity: Number(row._sum.quantity ?? 0),
        revenue: Number(row._sum.total ?? 0),
      })),
      salesSeries: salesSeriesRaw.map((row) => ({
        day: new Date(row.day).toISOString().slice(0, 10),
        revenue: Number(row.revenue),
        orders: Number(row.orders),
      })),
      orderStatus: orderStatus.map((row) => ({
        status: row.orderStatus,
        count: row._count._all,
      })),
    };
  }
}

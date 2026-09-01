import { Injectable } from '@nestjs/common';
import { OrderStatus, PaymentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { EntitlementsService } from '../billing/entitlements.service';
import { AuthUser } from '../auth/auth.types';
import { invalid } from '../common/http/errors';
import { QueryReportsDto } from './dto/query-reports.dto';

export const REPORT_KINDS = [
  'sales',
  'orders',
  'products',
  'customers',
  'inventory',
  'payments',
  'refunds',
  'tax',
] as const;

export type ReportKind = (typeof REPORT_KINDS)[number];

const ADVANCED_REPORTS = new Set<ReportKind>(['refunds', 'tax']);

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async run(actor: AuthUser, kind: string, query: QueryReportsDto) {
    const report = this.parseKind(kind);
    await this.assertAccess(actor, report);
    const range = this.range(query.from, query.to);
    switch (report) {
      case 'sales':
        return this.sales(actor.tenantId, range);
      case 'orders':
        return this.orders(actor.tenantId, range);
      case 'products':
        return this.products(actor.tenantId, range);
      case 'customers':
        return this.customers(actor.tenantId, range);
      case 'inventory':
        return this.inventory(actor.tenantId);
      case 'payments':
        return this.payments(actor.tenantId, range);
      case 'refunds':
        return this.refunds(actor.tenantId, range);
      case 'tax':
        return this.tax(actor.tenantId, range);
      default:
        invalid('Unknown report');
    }
  }

  async exportCsv(actor: AuthUser, kind: string, query: QueryReportsDto) {
    const data = await this.run(actor, kind, query);
    return this.toCsv(kind, data as Record<string, unknown>);
  }

  private parseKind(kind: string): ReportKind {
    if ((REPORT_KINDS as readonly string[]).includes(kind)) {
      return kind as ReportKind;
    }
    invalid('Unknown report');
  }

  private async assertAccess(actor: AuthUser, kind: ReportKind) {
    if (ADVANCED_REPORTS.has(kind)) {
      await this.entitlements.requireFeature(actor.tenantId, 'advanced_reports_enabled');
    }
  }

  private range(from?: string, to?: string) {
    const end = to ? new Date(`${to}T23:59:59.999Z`) : new Date();
    const start = from
      ? new Date(`${from}T00:00:00.000Z`)
      : new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
    return { gte: start, lte: end };
  }

  private orderWhere(tenantId: string, createdAt: { gte: Date; lte: Date }): Prisma.OrderWhereInput {
    return {
      tenantId,
      createdAt,
      orderStatus: { not: OrderStatus.CANCELLED },
    };
  }

  private async sales(tenantId: string, createdAt: { gte: Date; lte: Date }) {
    const where = {
      ...this.orderWhere(tenantId, createdAt),
      paymentStatus: { in: [PaymentStatus.PAID, PaymentStatus.AUTHORIZED, PaymentStatus.PARTIALLY_REFUNDED] },
    };
    const [summary, daily] = await Promise.all([
      this.prisma.order.aggregate({
        where,
        _sum: { total: true, tax: true, discount: true },
        _count: true,
      }),
      this.prisma.$queryRaw<Array<{ day: Date; orders: bigint; revenue: Prisma.Decimal }>>(Prisma.sql`
        SELECT DATE(created_at) AS day,
               COUNT(*) AS orders,
               COALESCE(SUM(total), 0) AS revenue
        FROM orders
        WHERE tenant_id = ${tenantId}
          AND created_at >= ${createdAt.gte}
          AND created_at <= ${createdAt.lte}
          AND order_status <> 'CANCELLED'
          AND payment_status IN ('PAID', 'AUTHORIZED', 'PARTIALLY_REFUNDED')
        GROUP BY DATE(created_at)
        ORDER BY day ASC
      `),
    ]);
    return {
      kind: 'sales',
      summary: {
        orders: summary._count,
        revenue: Number(summary._sum.total ?? 0),
        tax: Number(summary._sum.tax ?? 0),
        discount: Number(summary._sum.discount ?? 0),
      },
      rows: daily.map((row) => ({
        day: row.day,
        orders: Number(row.orders),
        revenue: Number(row.revenue),
      })),
    };
  }

  private async orders(tenantId: string, createdAt: { gte: Date; lte: Date }) {
    const where = this.orderWhere(tenantId, createdAt);
    const [total, byStatus, recent] = await Promise.all([
      this.prisma.order.count({ where }),
      this.prisma.order.groupBy({
        by: ['orderStatus'],
        where,
        _count: { _all: true },
        _sum: { total: true },
      }),
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          orderNumber: true,
          total: true,
          orderStatus: true,
          paymentStatus: true,
          createdAt: true,
          customer: { select: { name: true } },
        },
      }),
    ]);
    return {
      kind: 'orders',
      summary: { orders: total },
      rows: byStatus.map((row) => ({
        status: row.orderStatus,
        orders: row._count._all,
        revenue: Number(row._sum.total ?? 0),
      })),
      recent: recent.map((row) => ({
        id: row.id,
        orderNumber: row.orderNumber,
        customer: row.customer.name,
        total: Number(row.total),
        orderStatus: row.orderStatus,
        paymentStatus: row.paymentStatus,
        createdAt: row.createdAt,
      })),
    };
  }

  private async products(tenantId: string, createdAt: { gte: Date; lte: Date }) {
    const rows = await this.prisma.$queryRaw<
      Array<{ product_id: string; product_name: string; qty: bigint; revenue: Prisma.Decimal }>
    >(Prisma.sql`
      SELECT oi.product_id, oi.product_name, SUM(oi.quantity) AS qty, COALESCE(SUM(oi.total), 0) AS revenue
      FROM order_items oi
      INNER JOIN orders o ON o.id = oi.order_id
      WHERE oi.tenant_id = ${tenantId}
        AND o.tenant_id = ${tenantId}
        AND o.created_at >= ${createdAt.gte}
        AND o.created_at <= ${createdAt.lte}
        AND o.order_status <> 'CANCELLED'
      GROUP BY oi.product_id, oi.product_name
      ORDER BY revenue DESC
      LIMIT 50
    `);
    return {
      kind: 'products',
      summary: { products: rows.length },
      rows: rows.map((row) => ({
        id: row.product_id,
        productId: row.product_id,
        name: row.product_name,
        quantity: Number(row.qty),
        revenue: Number(row.revenue),
      })),
    };
  }

  private async customers(tenantId: string, createdAt: { gte: Date; lte: Date }) {
    const [newCustomers, top] = await Promise.all([
      this.prisma.customer.count({
        where: { tenantId, deletedAt: null, createdAt },
      }),
      this.prisma.customer.findMany({
        where: { tenantId, deletedAt: null },
        orderBy: { totalPurchases: 'desc' },
        take: 50,
        select: {
          id: true,
          name: true,
          email: true,
          customerCode: true,
          totalPurchases: true,
          createdAt: true,
        },
      }),
    ]);
    return {
      kind: 'customers',
      summary: { newCustomers },
      rows: top.map((row) => ({
        id: row.id,
        name: row.name,
        email: row.email,
        customerCode: row.customerCode,
        totalPurchases: Number(row.totalPurchases),
        createdAt: row.createdAt,
      })),
    };
  }

  private async inventory(tenantId: string) {
    const stocks = await this.prisma.stock.findMany({
      where: { tenantId },
      orderBy: { quantity: 'asc' },
      take: 100,
      include: {
        warehouse: { select: { name: true } },
        variant: {
          select: {
            sku: true,
            product: { select: { name: true } },
          },
        },
      },
    });
    const lowStock = stocks.filter((row) => row.quantity - row.reserved <= row.lowStockThreshold).length;
    return {
      kind: 'inventory',
      summary: { rows: stocks.length, lowStock },
      rows: stocks.map((row) => ({
        id: row.id,
        product: row.variant.product.name,
        sku: row.variant.sku,
        warehouse: row.warehouse.name,
        quantity: row.quantity,
        reserved: row.reserved,
        available: row.quantity - row.reserved,
        lowStockThreshold: row.lowStockThreshold,
        low: row.quantity - row.reserved <= row.lowStockThreshold,
      })),
    };
  }

  private async payments(tenantId: string, createdAt: { gte: Date; lte: Date }) {
    const [byStatus, recent] = await Promise.all([
      this.prisma.payment.groupBy({
        by: ['status', 'method'],
        where: { tenantId, createdAt },
        _count: { _all: true },
        _sum: { amount: true },
      }),
      this.prisma.payment.findMany({
        where: { tenantId, createdAt },
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          amount: true,
          status: true,
          method: true,
          provider: true,
          createdAt: true,
          order: { select: { orderNumber: true } },
        },
      }),
    ]);
    return {
      kind: 'payments',
      summary: {
        payments: byStatus.reduce((sum, row) => sum + row._count._all, 0),
        amount: byStatus.reduce((sum, row) => sum + Number(row._sum.amount ?? 0), 0),
      },
      rows: byStatus.map((row) => ({
        status: row.status,
        method: row.method,
        count: row._count._all,
        amount: Number(row._sum.amount ?? 0),
      })),
      recent: recent.map((row) => ({
        id: row.id,
        orderNumber: row.order.orderNumber,
        amount: Number(row.amount),
        status: row.status,
        method: row.method,
        provider: row.provider,
        createdAt: row.createdAt,
      })),
    };
  }

  private async refunds(tenantId: string, createdAt: { gte: Date; lte: Date }) {
    const where: Prisma.OrderWhereInput = {
      tenantId,
      createdAt,
      orderStatus: { in: [OrderStatus.REFUNDED, OrderStatus.RETURNED] },
    };
    const [summary, rows] = await Promise.all([
      this.prisma.order.aggregate({ where, _sum: { total: true }, _count: true }),
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          orderNumber: true,
          total: true,
          orderStatus: true,
          createdAt: true,
          customer: { select: { name: true } },
        },
      }),
    ]);
    return {
      kind: 'refunds',
      summary: { orders: summary._count, amount: Number(summary._sum.total ?? 0) },
      rows: rows.map((row) => ({
        id: row.id,
        orderNumber: row.orderNumber,
        customer: row.customer.name,
        total: Number(row.total),
        orderStatus: row.orderStatus,
        createdAt: row.createdAt,
      })),
    };
  }

  private async tax(tenantId: string, createdAt: { gte: Date; lte: Date }) {
    const summary = await this.prisma.order.aggregate({
      where: {
        ...this.orderWhere(tenantId, createdAt),
        paymentStatus: { in: [PaymentStatus.PAID, PaymentStatus.PARTIALLY_REFUNDED] },
      },
      _sum: { tax: true, total: true },
      _count: true,
    });
    const daily = await this.prisma.$queryRaw<
      Array<{ day: Date; tax: Prisma.Decimal; revenue: Prisma.Decimal }>
    >(Prisma.sql`
      SELECT DATE(created_at) AS day,
             COALESCE(SUM(tax), 0) AS tax,
             COALESCE(SUM(total), 0) AS revenue
      FROM orders
      WHERE tenant_id = ${tenantId}
        AND created_at >= ${createdAt.gte}
        AND created_at <= ${createdAt.lte}
        AND order_status <> 'CANCELLED'
        AND payment_status IN ('PAID', 'PARTIALLY_REFUNDED')
      GROUP BY DATE(created_at)
      ORDER BY day ASC
    `);
    return {
      kind: 'tax',
      summary: {
        orders: summary._count,
        tax: Number(summary._sum.tax ?? 0),
        revenue: Number(summary._sum.total ?? 0),
      },
      rows: daily.map((row) => ({
        day: row.day,
        tax: Number(row.tax),
        revenue: Number(row.revenue),
      })),
    };
  }

  private toCsv(kind: string, data: Record<string, unknown>) {
    const rows = (Array.isArray(data.rows) ? data.rows : []) as Array<Record<string, unknown>>;
    if (rows.length === 0) {
      return 'message\nNo rows';
    }
    const headers = Object.keys(rows[0]);
    const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const lines = [
      headers.join(','),
      ...rows.map((row) => headers.map((h) => escape(row[h])).join(',')),
    ];
    return `${kind}\n${lines.join('\n')}`;
  }
}

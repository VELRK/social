import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "@ai-business-saas/database";
import { query, execute, withTransaction } from "@ai-business-saas/database";
import type {
  Payment,
  PaymentRecordStatus,
  PaymentProviderName,
  PaymentTransaction,
  PaymentWebhookStatus,
} from "@ai-business-saas/shared-types";

interface PaymentRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  order_id: string;
  customer_id: string | null;
  provider: PaymentProviderName;
  provider_payment_id: string | null;
  amount: string;
  currency: string;
  status: PaymentRecordStatus;
  payment_link_url: string | null;
  idempotency_key: string;
  metadata: string | Record<string, unknown> | null;
  expires_at: Date | null;
  paid_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

function parseJson<T>(value: string | T | null): T | null {
  if (!value) return null;
  return typeof value === "string" ? (JSON.parse(value) as T) : value;
}

function mapPayment(row: PaymentRow): Payment {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    orderId: row.order_id,
    customerId: row.customer_id,
    provider: row.provider,
    providerPaymentId: row.provider_payment_id,
    amount: Number(row.amount),
    currency: row.currency,
    status: row.status,
    paymentLinkUrl: row.payment_link_url,
    idempotencyKey: row.idempotency_key,
    metadata: parseJson<Record<string, unknown>>(row.metadata),
    expiresAt: row.expires_at,
    paidAt: row.paid_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class PaymentRepository {
  async findById(tenantId: string, paymentId: string): Promise<Payment | null> {
    const rows = await query<PaymentRow[]>(
      `SELECT * FROM payments WHERE tenant_id = ? AND id = ? LIMIT 1`,
      [tenantId, paymentId]
    );
    return rows[0] ? mapPayment(rows[0]) : null;
  }

  async findByIdGlobal(paymentId: string): Promise<Payment | null> {
    const rows = await query<PaymentRow[]>(
      `SELECT * FROM payments WHERE id = ? LIMIT 1`,
      [paymentId]
    );
    return rows[0] ? mapPayment(rows[0]) : null;
  }

  async findByIdempotencyKey(tenantId: string, idempotencyKey: string): Promise<Payment | null> {
    const rows = await query<PaymentRow[]>(
      `SELECT * FROM payments WHERE tenant_id = ? AND idempotency_key = ? LIMIT 1`,
      [tenantId, idempotencyKey]
    );
    return rows[0] ? mapPayment(rows[0]) : null;
  }

  async search(tenantId: string, opts: {
    orderId?: string;
    status?: string;
    page: number;
    limit: number;
  }) {
    const conditions = ["tenant_id = ?"];
    const params: (string | number)[] = [tenantId];

    if (opts.orderId) {
      conditions.push("order_id = ?");
      params.push(opts.orderId);
    }
    if (opts.status) {
      conditions.push("status = ?");
      params.push(opts.status);
    }

    const where = conditions.join(" AND ");
    const offset = (opts.page - 1) * opts.limit;

    const [countRows, rows] = await Promise.all([
      query<RowDataPacket[]>(`SELECT COUNT(*) as total FROM payments WHERE ${where}`, params),
      query<PaymentRow[]>(
        `SELECT * FROM payments WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
        [...params, opts.limit, offset]
      ),
    ]);

    return {
      items: rows.map(mapPayment),
      total: Number(countRows[0]?.total ?? 0),
    };
  }

  async create(data: {
    id: string;
    tenantId: string;
    orderId: string;
    customerId?: string;
    provider: string;
    providerPaymentId?: string;
    amount: number;
    currency: string;
    paymentLinkUrl?: string;
    idempotencyKey: string;
    expiresAt?: Date;
    metadata?: Record<string, unknown>;
  }) {
    await execute(
      `INSERT INTO payments
        (id, tenant_id, order_id, customer_id, provider, provider_payment_id,
         amount, currency, payment_link_url, idempotency_key, expires_at, metadata)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id,
        data.tenantId,
        data.orderId,
        data.customerId ?? null,
        data.provider,
        data.providerPaymentId ?? null,
        data.amount,
        data.currency,
        data.paymentLinkUrl ?? null,
        data.idempotencyKey,
        data.expiresAt ?? null,
        data.metadata ? JSON.stringify(data.metadata) : null,
      ]
    );
    return this.findById(data.tenantId, data.id);
  }

  async updateStatus(
    tenantId: string,
    paymentId: string,
    data: {
      status: PaymentRecordStatus;
      providerPaymentId?: string;
      paidAt?: Date;
    }
  ) {
    await execute(
      `UPDATE payments
       SET status = ?, provider_payment_id = COALESCE(?, provider_payment_id),
           paid_at = COALESCE(?, paid_at)
       WHERE tenant_id = ? AND id = ?`,
      [data.status, data.providerPaymentId ?? null, data.paidAt ?? null, tenantId, paymentId]
    );
    return this.findById(tenantId, paymentId);
  }

  async createTransaction(data: {
    id: string;
    tenantId: string;
    paymentId: string;
    type: PaymentTransaction["type"];
    amount: number;
    currency: string;
    status: PaymentTransaction["status"];
    providerTransactionId?: string;
  }) {
    await execute(
      `INSERT INTO payment_transactions
        (id, tenant_id, payment_id, type, amount, currency, status, provider_transaction_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id,
        data.tenantId,
        data.paymentId,
        data.type,
        data.amount,
        data.currency,
        data.status,
        data.providerTransactionId ?? null,
      ]
    );
  }

  async findWebhookByEvent(provider: string, providerEventId: string) {
    const rows = await query<RowDataPacket[]>(
      `SELECT id FROM payment_webhooks
       WHERE provider = ? AND provider_event_id = ? LIMIT 1`,
      [provider, providerEventId]
    );
    return rows[0]?.id ?? null;
  }

  async createWebhook(data: {
    id: string;
    tenantId: string;
    provider: string;
    eventType: string;
    providerEventId: string;
    paymentId?: string;
    payload: unknown;
    signature?: string;
    status: PaymentWebhookStatus;
    errorMessage?: string;
  }) {
    await execute(
      `INSERT INTO payment_webhooks
        (id, tenant_id, provider, event_type, provider_event_id, payment_id,
         payload, signature, status, processed_at, error_message)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id,
        data.tenantId,
        data.provider,
        data.eventType,
        data.providerEventId,
        data.paymentId ?? null,
        JSON.stringify(data.payload),
        data.signature ?? null,
        data.status,
        data.status === "processed" ? new Date() : null,
        data.errorMessage ?? null,
      ]
    );
  }

  async markOrderPaid(tenantId: string, orderId: string, userId?: string) {
    await withTransaction(async (conn) => {
      const [orderRows] = await conn.query<RowDataPacket[]>(
        `SELECT status, payment_status FROM orders
         WHERE tenant_id = ? AND id = ? AND deleted_at IS NULL LIMIT 1`,
        [tenantId, orderId]
      );
      const order = orderRows[0];
      if (!order) return;

      await conn.execute(
        `UPDATE orders SET payment_status = 'paid', status = 'confirmed'
         WHERE tenant_id = ? AND id = ?`,
        [tenantId, orderId]
      );

      if (order.status !== "confirmed") {
        await conn.execute(
          `INSERT INTO order_status_history
            (id, tenant_id, order_id, from_status, to_status, changed_by_user_id, notes)
           VALUES (?, ?, ?, ?, 'confirmed', ?, 'Payment received')`,
          [randomUUID(), tenantId, orderId, order.status, userId ?? null]
        );
      }
    });
  }
}

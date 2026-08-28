import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "@ai-business-saas/database";
import { query, execute } from "@ai-business-saas/database";
import type {
  Shipment,
  ShipmentEvent,
  ShipmentStatus,
  OrderAddress,
  ShippingProviderName,
} from "@ai-business-saas/shared-types";

interface ShipmentRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  order_id: string;
  invoice_id: string | null;
  provider: ShippingProviderName;
  provider_shipment_id: string | null;
  tracking_number: string | null;
  tracking_url: string | null;
  status: ShipmentStatus;
  carrier: string | null;
  shipping_address: string | OrderAddress | null;
  estimated_delivery_at: Date | null;
  delivered_at: Date | null;
  metadata: string | Record<string, unknown> | null;
  created_at: Date;
  updated_at: Date;
}

interface EventRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  shipment_id: string;
  status: string;
  description: string | null;
  location: string | null;
  occurred_at: Date;
  created_at: Date;
}

function parseJson<T>(value: string | T | null): T | null {
  if (!value) return null;
  return typeof value === "string" ? (JSON.parse(value) as T) : value;
}

function mapShipment(row: ShipmentRow): Shipment {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    orderId: row.order_id,
    invoiceId: row.invoice_id,
    provider: row.provider,
    providerShipmentId: row.provider_shipment_id,
    trackingNumber: row.tracking_number,
    trackingUrl: row.tracking_url,
    status: row.status,
    carrier: row.carrier,
    shippingAddress: parseJson<OrderAddress>(row.shipping_address),
    estimatedDeliveryAt: row.estimated_delivery_at,
    deliveredAt: row.delivered_at,
    metadata: parseJson<Record<string, unknown>>(row.metadata),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapEvent(row: EventRow): ShipmentEvent {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    shipmentId: row.shipment_id,
    status: row.status,
    description: row.description,
    location: row.location,
    occurredAt: row.occurred_at,
    createdAt: row.created_at,
  };
}

export class ShipmentRepository {
  async findById(tenantId: string, shipmentId: string): Promise<Shipment | null> {
    const rows = await query<ShipmentRow[]>(
      `SELECT * FROM shipments WHERE tenant_id = ? AND id = ? LIMIT 1`,
      [tenantId, shipmentId]
    );
    return rows[0] ? mapShipment(rows[0]) : null;
  }

  async findByOrderId(tenantId: string, orderId: string): Promise<Shipment | null> {
    const rows = await query<ShipmentRow[]>(
      `SELECT * FROM shipments WHERE tenant_id = ? AND order_id = ? LIMIT 1`,
      [tenantId, orderId]
    );
    return rows[0] ? mapShipment(rows[0]) : null;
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
      query<RowDataPacket[]>(`SELECT COUNT(*) as total FROM shipments WHERE ${where}`, params),
      query<ShipmentRow[]>(
        `SELECT * FROM shipments WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
        [...params, opts.limit, offset]
      ),
    ]);

    return { items: rows.map(mapShipment), total: Number(countRows[0]?.total ?? 0) };
  }

  async create(data: {
    id: string;
    tenantId: string;
    orderId: string;
    invoiceId?: string;
    provider: string;
    providerShipmentId: string;
    trackingNumber: string;
    trackingUrl: string;
    status: ShipmentStatus;
    carrier: string;
    shippingAddress: OrderAddress;
    estimatedDeliveryAt: Date;
    initialEvent: { status: string; description: string; location?: string };
  }) {
    await execute(
      `INSERT INTO shipments
        (id, tenant_id, order_id, invoice_id, provider, provider_shipment_id,
         tracking_number, tracking_url, status, carrier, shipping_address, estimated_delivery_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id,
        data.tenantId,
        data.orderId,
        data.invoiceId ?? null,
        data.provider,
        data.providerShipmentId,
        data.trackingNumber,
        data.trackingUrl,
        data.status,
        data.carrier,
        JSON.stringify(data.shippingAddress),
        data.estimatedDeliveryAt,
      ]
    );

    await this.addEvent({
      id: randomUUID(),
      tenantId: data.tenantId,
      shipmentId: data.id,
      status: data.initialEvent.status,
      description: data.initialEvent.description,
      location: data.initialEvent.location,
      occurredAt: new Date(),
    });

    return this.findById(data.tenantId, data.id);
  }

  async addEvent(data: {
    id: string;
    tenantId: string;
    shipmentId: string;
    status: string;
    description?: string;
    location?: string;
    occurredAt: Date;
  }) {
    await execute(
      `INSERT INTO shipment_events
        (id, tenant_id, shipment_id, status, description, location, occurred_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        data.id,
        data.tenantId,
        data.shipmentId,
        data.status,
        data.description ?? null,
        data.location ?? null,
        data.occurredAt,
      ]
    );
  }

  async getEvents(tenantId: string, shipmentId: string): Promise<ShipmentEvent[]> {
    const rows = await query<EventRow[]>(
      `SELECT * FROM shipment_events
       WHERE tenant_id = ? AND shipment_id = ?
       ORDER BY occurred_at ASC`,
      [tenantId, shipmentId]
    );
    return rows.map(mapEvent);
  }
}

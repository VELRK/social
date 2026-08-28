import { randomUUID } from "node:crypto";
import type { CreateShipmentInput } from "@ai-business-saas/validation";
import type { Shipment, ShipmentTracking } from "@ai-business-saas/shared-types";
import { ShipmentRepository } from "./repository.js";
import { OrderRepository } from "../orders/repository.js";
import { InvoiceRepository } from "../invoices/repository.js";
import { getShippingProvider } from "./providers/index.js";
import { AppError } from "../../shared/utils.js";

const repo = new ShipmentRepository();
const orderRepo = new OrderRepository();
const invoiceRepo = new InvoiceRepository();

export class ShipmentService {
  async list(tenantId: string, opts: {
    orderId?: string;
    status?: string;
    page: number;
    limit: number;
  }) {
    const { items, total } = await repo.search(tenantId, opts);
    return {
      items,
      meta: {
        page: opts.page,
        limit: opts.limit,
        total,
        totalPages: Math.ceil(total / opts.limit),
      },
    };
  }

  async get(tenantId: string, shipmentId: string) {
    const shipment = await repo.findById(tenantId, shipmentId);
    if (!shipment) throw new AppError("NOT_FOUND", "Shipment not found", 404);
    return shipment;
  }

  async getTracking(tenantId: string, shipmentId: string): Promise<ShipmentTracking> {
    const shipment = await this.get(tenantId, shipmentId);
    const events = await repo.getEvents(tenantId, shipmentId);
    return {
      shipmentId: shipment.id,
      trackingNumber: shipment.trackingNumber,
      status: shipment.status,
      carrier: shipment.carrier,
      trackingUrl: shipment.trackingUrl,
      estimatedDeliveryAt: shipment.estimatedDeliveryAt,
      deliveredAt: shipment.deliveredAt,
      events,
    };
  }

  async create(tenantId: string, input: CreateShipmentInput) {
    const result = await this.createFromOrder(tenantId, input.orderId, input.provider);
    if (!result) {
      throw new AppError("BAD_REQUEST", "Order has no shipping address", 400);
    }
    return result;
  }

  async createFromOrder(tenantId: string, orderId: string, providerName?: string): Promise<Shipment | null> {
    const existing = await repo.findByOrderId(tenantId, orderId);
    if (existing) return existing;

    const order = await orderRepo.findById(tenantId, orderId);
    if (!order) throw new AppError("NOT_FOUND", "Order not found", 404);
    if (!order.shippingAddress) return null;
    if (order.paymentStatus !== "paid") {
      throw new AppError("BAD_REQUEST", "Shipment can only be created for paid orders", 400);
    }

    const invoice = await invoiceRepo.findByOrderId(tenantId, orderId);
    const provider = getShippingProvider(providerName ?? "mock");
    const shipmentId = randomUUID();

    const label = await provider.createShipment({
      shipmentId,
      orderId: order.id,
      orderNumber: order.orderNumber,
      shippingAddress: order.shippingAddress,
    });

    const shipment = await repo.create({
      id: shipmentId,
      tenantId,
      orderId: order.id,
      invoiceId: invoice?.id,
      provider: provider.name,
      providerShipmentId: label.providerShipmentId,
      trackingNumber: label.trackingNumber,
      trackingUrl: label.trackingUrl,
      status: label.initialStatus,
      carrier: label.carrier,
      shippingAddress: order.shippingAddress,
      estimatedDeliveryAt: label.estimatedDeliveryAt,
      initialEvent: label.initialEvent,
    });

    if (!shipment) throw new AppError("CREATE_FAILED", "Failed to create shipment", 500);
    return shipment;
  }
}

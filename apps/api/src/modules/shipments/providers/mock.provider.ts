import { randomUUID } from "node:crypto";
import { loadConfig } from "@ai-business-saas/config";
import type { CreateShipmentParams, ShipmentLabelResult, ShippingProvider } from "./types.js";

export class MockShippingProvider implements ShippingProvider {
  readonly name = "mock";

  async createShipment(params: CreateShipmentParams): Promise<ShipmentLabelResult> {
    const config = loadConfig();
    const trackingNumber = `TRK${Date.now().toString(36).toUpperCase()}`;
    const providerShipmentId = `mock_ship_${params.shipmentId}`;
    const estimatedDeliveryAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);

    return {
      providerShipmentId,
      trackingNumber,
      trackingUrl: `${config.payment.publicApiUrl}/api/v1/shipments/${params.shipmentId}/tracking`,
      carrier: "Mock Logistics",
      estimatedDeliveryAt,
      initialStatus: "label_created",
      initialEvent: {
        status: "label_created",
        description: "Shipping label created",
        location: params.shippingAddress.city,
      },
    };
  }
}

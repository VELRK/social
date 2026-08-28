import type { OrderAddress, ShipmentStatus } from "@ai-business-saas/shared-types";

export interface CreateShipmentParams {
  shipmentId: string;
  orderId: string;
  orderNumber: string;
  shippingAddress: OrderAddress;
}

export interface ShipmentLabelResult {
  providerShipmentId: string;
  trackingNumber: string;
  trackingUrl: string;
  carrier: string;
  estimatedDeliveryAt: Date;
  initialStatus: ShipmentStatus;
  initialEvent: {
    status: string;
    description: string;
    location?: string;
  };
}

export interface ShippingProvider {
  readonly name: string;
  createShipment(params: CreateShipmentParams): Promise<ShipmentLabelResult>;
}

import type { ShippingProvider } from "./types.js";
import { MockShippingProvider } from "./mock.provider.js";
import { AppError } from "../../../shared/utils.js";

const providers: Record<string, ShippingProvider> = {
  mock: new MockShippingProvider(),
};

export function getShippingProvider(name: string): ShippingProvider {
  const provider = providers[name];
  if (!provider) {
    throw new AppError("UNSUPPORTED_PROVIDER", `Shipping provider '${name}' is not supported`, 400);
  }
  return provider;
}

export type { ShippingProvider, CreateShipmentParams, ShipmentLabelResult } from "./types.js";

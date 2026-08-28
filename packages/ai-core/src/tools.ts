import type { IntentType, ToolDefinition, ToolSelectionResult } from "./types.js";

const TOOL_CATALOG: Record<IntentType, ToolDefinition[]> = {
  greeting: [],
  price_enquiry: [
    { name: "catalog.search", capability: "catalog", description: "Search products" },
    { name: "catalog.get", capability: "catalog", description: "Get product details and price" },
    { name: "catalog.check_stock", capability: "inventory", description: "Check stock availability" },
  ],
  stock_enquiry: [
    { name: "catalog.search", capability: "catalog", description: "Search products" },
    { name: "catalog.check_stock", capability: "inventory", description: "Check stock availability" },
  ],
  purchase_intent: [
    { name: "catalog.search", capability: "catalog", description: "Search products" },
    { name: "catalog.check_stock", capability: "inventory", description: "Check stock" },
    { name: "cart.create", capability: "cart", description: "Create cart" },
    { name: "cart.add_item", capability: "cart", description: "Add item to cart" },
    { name: "cart.calculate", capability: "cart", description: "Calculate cart total" },
    { name: "order.create_pending", capability: "order", description: "Create pending order" },
    { name: "payment.create_link", capability: "payment", description: "Create payment link" },
  ],
  product_search: [
    { name: "catalog.search", capability: "catalog", description: "Search products in catalog" },
    { name: "catalog.get", capability: "catalog", description: "Get product details" },
    { name: "catalog.check_stock", capability: "inventory", description: "Check stock availability" },
  ],
  order_status: [
    { name: "order.get", capability: "order", description: "Get order details" },
    { name: "order.status", capability: "order", description: "Get order status" },
    { name: "shipping.get_tracking", capability: "shipping", description: "Get shipment tracking" },
  ],
  payment: [
    { name: "payment.create_link", capability: "payment", description: "Create payment link" },
    { name: "payment.get_status", capability: "payment", description: "Get payment status" },
    { name: "invoice.get", capability: "invoice", description: "Get invoice" },
  ],
  shipping: [
    { name: "shipping.get_tracking", capability: "shipping", description: "Get tracking info" },
    { name: "shipping.status", capability: "shipping", description: "Get shipment status" },
  ],
  appointment: [
    { name: "appointment.available_slots", capability: "appointment", description: "List available slots" },
    { name: "appointment.create", capability: "appointment", description: "Book appointment" },
  ],
  lead: [
    { name: "lead.create", capability: "lead", description: "Create a lead" },
    { name: "lead.qualify", capability: "lead", description: "Qualify lead" },
    { name: "customer.search", capability: "lead", description: "Search customers" },
  ],
  human_request: [
    { name: "automation.handoff", capability: "followup", description: "Hand off to human agent" },
    { name: "task.create", capability: "followup", description: "Create handoff task" },
  ],
  support: [
    { name: "conversation.get", capability: "followup", description: "Get conversation history" },
    { name: "followup.create", capability: "followup", description: "Schedule follow-up" },
    { name: "task.create", capability: "followup", description: "Create support task" },
  ],
  unknown: [
    { name: "catalog.search", capability: "catalog", description: "Search products" },
    { name: "customer.search", capability: "lead", description: "Search customers" },
  ],
};

export function selectTools(
  intent: IntentType,
  capabilities: string[]
): ToolSelectionResult {
  const candidates = TOOL_CATALOG[intent] ?? TOOL_CATALOG.unknown;
  const enabled = new Set(capabilities);
  const tools = candidates.filter((t) => enabled.has(t.capability));

  const reasoning =
    tools.length > 0
      ? `Intent '${intent}' matched ${tools.length} tool(s) for capabilities: ${[...new Set(tools.map((t) => t.capability))].join(", ")}`
      : `Intent '${intent}' matched but no tools available for tenant capabilities`;

  return { intent, tools, reasoning };
}

export function formatToolsForPrompt(tools: ToolDefinition[]): string {
  if (tools.length === 0) return "No business tools are available for this request.";
  return tools.map((t) => `- ${t.name}: ${t.description}`).join("\n");
}

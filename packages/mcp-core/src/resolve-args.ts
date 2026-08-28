import type { McpSessionContext } from "./types.js";
import { isMcpToolName, type McpToolName } from "./registry.js";

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const ORDER_NUMBER_RE = /ORD-\d{8}-[A-Z0-9]{6}/i;

function extractUuid(text: string): string | undefined {
  return text.match(UUID_RE)?.[0];
}

function extractOrderNumber(text: string): string | undefined {
  return text.match(ORDER_NUMBER_RE)?.[0];
}

function extractSearchQuery(text: string): string {
  const cleaned = text
    .replace(/[^\w\s@.-]/g, " ")
    .replace(/\b(show|find|search|get|check|what|do you have|products?|orders?|status|track|payment|invoice)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length >= 2 ? cleaned : text.trim();
}

export function resolveToolArgs(
  toolName: string,
  userMessage: string,
  ctx: McpSessionContext
): Record<string, unknown> {
  if (!isMcpToolName(toolName)) return {};

  const uuid = extractUuid(userMessage);
  const orderNumber = extractOrderNumber(userMessage);
  const q = extractSearchQuery(userMessage);
  const scheduledAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  const defaults: Partial<Record<McpToolName, Record<string, unknown>>> = {
    "customer.search": { q, page: 1 },
    "lead.search": { q, page: 1 },
    "catalog.search": { q, page: 1 },
    "catalog.categories": {},
    "cart.get": {
      customerId: ctx.customerId ?? undefined,
      conversationId: ctx.conversationId ?? undefined,
    },
    "order.get": uuid ? { orderId: uuid } : {},
    "order.status": uuid
      ? { orderId: uuid }
      : orderNumber
        ? { orderNumber }
        : {},
    "payment.create_link": uuid ? { orderId: uuid } : {},
    "payment.get_status": uuid ? { orderId: uuid } : {},
    "invoice.get": uuid ? { orderId: uuid } : {},
    "shipping.get_tracking": uuid ? { orderId: uuid } : {},
    "shipping.status": uuid ? { orderId: uuid } : {},
    "catalog.get": uuid ? { productId: uuid } : {},
    "catalog.check_stock": uuid ? { variantId: uuid } : {},
    "conversation.get": {
      conversationId: ctx.conversationId ?? uuid,
    },
    "lead.create": { notes: userMessage.slice(0, 500) },
    "task.create": {
      title: "Customer request",
      description: userMessage.slice(0, 2000),
      customerId: ctx.customerId ?? undefined,
      conversationId: ctx.conversationId ?? undefined,
      priority: "medium",
    },
    "followup.create": {
      customerId: ctx.customerId ?? undefined,
      conversationId: ctx.conversationId ?? undefined,
      notes: userMessage.slice(0, 2000),
      scheduledAt,
    },
    "automation.create_followup": {
      customerId: ctx.customerId ?? undefined,
      conversationId: ctx.conversationId ?? undefined,
      notes: userMessage.slice(0, 2000),
      scheduledAt,
    },
    "automation.assign_agent": {
      conversationId: ctx.conversationId ?? uuid,
    },
    "appointment.available_slots": { date: new Date().toISOString().slice(0, 10) },
    "membership.plans": {},
  };

  return defaults[toolName] ?? {};
}

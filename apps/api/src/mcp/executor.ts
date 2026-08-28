import type { McpSessionContext, ToolInvokeResult } from "@ai-business-saas/mcp-core";
import {
  isMcpToolName,
  toolInputSchemas,
  type McpToolName,
} from "@ai-business-saas/mcp-core";
import { CustomerService } from "../modules/customers/service.js";
import { LeadService } from "../modules/leads/service.js";
import { ConversationService } from "../modules/conversations/service.js";
import { TaskService } from "../modules/tasks/service.js";
import { FollowupService } from "../modules/followups/service.js";
import { ProductService } from "../modules/products/service.js";
import { CategoryService } from "../modules/categories/service.js";
import { VariantService } from "../modules/variants/service.js";
import { CartService } from "../modules/carts/service.js";
import { OrderService } from "../modules/orders/service.js";
import { PaymentService } from "../modules/payments/service.js";
import { InvoiceService } from "../modules/invoices/service.js";
import { ShipmentService } from "../modules/shipments/service.js";
import { connectorFactory } from "../connectors/factory.js";
import { ChannelRepository } from "../modules/channels/repository.js";
import { AppError } from "../shared/utils.js";

const customers = new CustomerService();
const leads = new LeadService();
const conversations = new ConversationService();
const tasks = new TaskService();
const followups = new FollowupService();
const products = new ProductService();
const categories = new CategoryService();
const variants = new VariantService();
const carts = new CartService();
const orders = new OrderService();
const payments = new PaymentService();
const invoices = new InvoiceService();
const shipments = new ShipmentService();
const channelRepo = new ChannelRepository();

export class BusinessToolExecutor {
  async invoke(
    ctx: McpSessionContext,
    toolName: string,
    rawArgs: Record<string, unknown> = {}
  ): Promise<ToolInvokeResult> {
    if (!isMcpToolName(toolName)) {
      return { tool: toolName, success: false, error: `Unknown tool: ${toolName}` };
    }

    const schema = toolInputSchemas[toolName];
    const parsed = schema.safeParse(rawArgs);
    if (!parsed.success) {
      return { tool: toolName, success: false, error: parsed.error.message };
    }

    try {
      const data = await this.dispatch(ctx, toolName, parsed.data as Record<string, unknown>);
      return { tool: toolName, success: true, data };
    } catch (err) {
      const message = err instanceof AppError ? err.message : err instanceof Error ? err.message : String(err);
      return { tool: toolName, success: false, error: message };
    }
  }

  private async dispatch(
    ctx: McpSessionContext,
    toolName: McpToolName,
    args: Record<string, unknown>
  ): Promise<unknown> {
    const { tenantId } = ctx;

    switch (toolName) {
      case "customer.search":
        return customers.list(tenantId, {
          q: args.q as string | undefined,
          page: (args.page as number) ?? 1,
          limit: 10,
        });

      case "customer.get":
        return customers.get(tenantId, args.customerId as string);

      case "customer.create":
        return customers.create(tenantId, {
          firstName: args.firstName as string | undefined,
          lastName: args.lastName as string | undefined,
          email: args.email as string | undefined,
          phone: args.phone as string | undefined,
          notes: args.notes as string | undefined,
        });

      case "customer.update":
        return customers.update(tenantId, args.customerId as string, {
          firstName: args.firstName as string | undefined,
          lastName: args.lastName as string | undefined,
          email: args.email as string | undefined,
          phone: args.phone as string | undefined,
          notes: args.notes as string | undefined,
        });

      case "lead.create":
        return leads.create(tenantId, {
          firstName: args.firstName as string | undefined,
          lastName: args.lastName as string | undefined,
          email: args.email as string | undefined,
          phone: args.phone as string | undefined,
          notes: args.notes as string | undefined,
        });

      case "lead.search":
        return leads.list(tenantId, {
          q: args.q as string | undefined,
          status: args.status as string | undefined,
          page: (args.page as number) ?? 1,
          limit: 10,
        });

      case "lead.get":
        return leads.get(tenantId, args.leadId as string);

      case "lead.update":
        return leads.update(tenantId, args.leadId as string, {
          firstName: args.firstName as string | undefined,
          lastName: args.lastName as string | undefined,
          email: args.email as string | undefined,
          phone: args.phone as string | undefined,
          status: args.status as "new" | "contacted" | "qualified" | "converted" | "lost" | undefined,
          notes: args.notes as string | undefined,
        });

      case "lead.qualify":
        return leads.qualify(
          tenantId,
          args.leadId as string,
          args.status as "contacted" | "qualified" | "converted" | "lost",
          args.notes as string | undefined
        );

      case "conversation.get":
        return conversations.get(tenantId, args.conversationId as string);

      case "conversation.history":
        return conversations.getHistory(
          tenantId,
          args.conversationId as string
        );

      case "task.create":
        return tasks.create(tenantId, {
          title: args.title as string,
          description: args.description as string | undefined,
          priority: args.priority as "low" | "medium" | "high" | undefined,
          customerId: (args.customerId as string | undefined) ?? ctx.customerId ?? undefined,
          conversationId: (args.conversationId as string | undefined) ?? ctx.conversationId ?? undefined,
        });

      case "followup.create":
      case "automation.create_followup":
        return followups.create(tenantId, {
          customerId: (args.customerId as string | undefined) ?? ctx.customerId ?? undefined,
          conversationId: (args.conversationId as string | undefined) ?? ctx.conversationId ?? undefined,
          notes: args.notes as string | undefined,
          scheduledAt: (args.scheduledAt as string) ?? new Date(Date.now() + 86400000).toISOString(),
        });

      case "catalog.search": {
        const connector = await connectorFactory.getConnector(tenantId);
        return connector.searchProducts(tenantId, {
          q: args.q as string | undefined,
          page: (args.page as number) ?? 1,
          limit: 10,
        });
      }

      case "catalog.get": {
        const connector = await connectorFactory.getConnector(tenantId);
        return connector.getProduct(tenantId, args.productId as string);
      }

      case "catalog.categories":
        return categories.list(tenantId, args.parentId as string | undefined);

      case "catalog.check_stock": {
        const connector = await connectorFactory.getConnector(tenantId);
        return connector.checkStock(tenantId, args.variantId as string);
      }

      case "cart.get": {
        if (args.cartId) {
          return carts.get(tenantId, args.cartId as string);
        }
        const customerId = (args.customerId as string | undefined) ?? ctx.customerId ?? undefined;
        const conversationId = (args.conversationId as string | undefined) ?? ctx.conversationId ?? undefined;
        if (!customerId && !conversationId) {
          throw new AppError("BAD_REQUEST", "customerId, conversationId, or cartId is required", 400);
        }
        return carts.getActive(tenantId, { customerId, conversationId });
      }

      case "cart.create":
        return carts.create(tenantId, {
          customerId: (args.customerId as string | undefined) ?? ctx.customerId ?? undefined,
          conversationId: (args.conversationId as string | undefined) ?? ctx.conversationId ?? undefined,
        });

      case "cart.add_item":
        return carts.addItem(tenantId, args.cartId as string, {
          variantId: args.variantId as string,
          quantity: (args.quantity as number) ?? 1,
        });

      case "cart.remove_item":
        await carts.removeItem(tenantId, args.cartId as string, args.itemId as string);
        return { removed: true, cartId: args.cartId, itemId: args.itemId };

      case "cart.calculate":
        return carts.calculate(tenantId, args.cartId as string);

      case "order.get": {
        const connector = await connectorFactory.getConnector(tenantId);
        return connector.getOrder(tenantId, args.orderId as string);
      }

      case "order.create_pending":
        return orders.create(tenantId, {
          cartId: args.cartId as string,
          customerId: (args.customerId as string | undefined) ?? ctx.customerId ?? undefined,
          conversationId: (args.conversationId as string | undefined) ?? ctx.conversationId ?? undefined,
        });

      case "order.cancel":
        return orders.update(tenantId, args.orderId as string, {
          status: "cancelled",
          notes: args.notes as string | undefined,
        });

      case "order.status": {
        const connector = await connectorFactory.getConnector(tenantId);
        if (args.orderId) {
          const order = await connector.getOrder(tenantId, args.orderId as string) as Record<string, unknown>;
          return {
            orderId: order.id ?? order.orderId,
            orderNumber: order.orderNumber,
            status: order.status,
            paymentStatus: order.paymentStatus,
            total: order.total,
            currency: order.currency,
            provider: connector.provider,
          };
        }
        if (args.orderNumber) {
          const result = await orders.list(tenantId, {
            q: args.orderNumber as string,
            page: 1,
            limit: 1,
          });
          const order = result.items[0];
          if (!order) throw new AppError("NOT_FOUND", "Order not found", 404);
          return {
            orderId: order.id,
            orderNumber: order.orderNumber,
            status: order.status,
            paymentStatus: order.paymentStatus,
            total: order.total,
            currency: order.currency,
            provider: connector.provider,
          };
        }
        throw new AppError("BAD_REQUEST", "orderId or orderNumber is required", 400);
      }

      case "payment.create_link":
        return payments.create(tenantId, { orderId: args.orderId as string });

      case "payment.get_status": {
        const result = await payments.list(tenantId, {
          orderId: args.orderId as string,
          page: 1,
          limit: 1,
        });
        const payment = result.items[0];
        if (!payment) throw new AppError("NOT_FOUND", "No payment found for order", 404);
        return {
          paymentId: payment.id,
          orderId: payment.orderId,
          status: payment.status,
          amount: payment.amount,
          currency: payment.currency,
          paymentLinkUrl: payment.paymentLinkUrl,
        };
      }

      case "invoice.get": {
        const invoiceList = await invoices.list(tenantId, {
          orderId: args.orderId as string,
          page: 1,
          limit: 1,
        });
        const invoice = invoiceList.items[0];
        if (!invoice) throw new AppError("NOT_FOUND", "Invoice not found for order", 404);
        return invoices.get(tenantId, invoice.id);
      }

      case "invoice.generate":
        return invoices.generate(tenantId, { orderId: args.orderId as string });

      case "shipping.create":
        return shipments.create(tenantId, {
          orderId: args.orderId as string,
          provider: args.provider as "mock" | "shiprocket" | "delhivery" | undefined,
        });

      case "shipping.get_tracking":
      case "shipping.status": {
        const shipmentList = await shipments.list(tenantId, {
          orderId: args.orderId as string,
          page: 1,
          limit: 1,
        });
        const shipment = shipmentList.items[0];
        if (!shipment) throw new AppError("NOT_FOUND", "Shipment not found for order", 404);
        if (toolName === "shipping.status") {
          return {
            shipmentId: shipment.id,
            orderId: shipment.orderId,
            status: shipment.status,
            trackingNumber: shipment.trackingNumber,
            carrier: shipment.carrier,
          };
        }
        return shipments.getTracking(tenantId, shipment.id);
      }

      case "appointment.available_slots":
        return {
          date: (args.date as string) ?? new Date().toISOString().slice(0, 10),
          slots: [
            { id: "slot-09", time: "09:00", available: true },
            { id: "slot-11", time: "11:00", available: true },
            { id: "slot-14", time: "14:00", available: false },
            { id: "slot-16", time: "16:00", available: true },
          ],
          note: "Appointment booking is a stub — full scheduling in a future phase.",
        };

      case "appointment.create":
        return {
          appointmentId: `apt-${Date.now()}`,
          slotId: args.slotId,
          customerId: args.customerId ?? ctx.customerId,
          status: "confirmed",
          note: "Stub appointment — not persisted yet.",
        };

      case "membership.plans":
        return {
          plans: [
            { id: "basic", name: "Basic", price: 999, currency: "INR", interval: "month" },
            { id: "premium", name: "Premium", price: 1999, currency: "INR", interval: "month" },
          ],
          note: "Membership module stub — full membership in a future phase.",
        };

      case "automation.assign_agent": {
        const conversation = await conversations.update(tenantId, args.conversationId as string, {
          status: "handoff",
        });
        return { conversationId: conversation.id, status: conversation.status, assigned: true };
      }

      case "automation.handoff": {
        const conversation = await conversations.update(tenantId, args.conversationId as string, {
          status: "handoff",
        });
        await tasks.create(tenantId, {
          title: "Human handoff requested",
          description: (args.reason as string | undefined) ?? "AI requested human agent",
          priority: "high",
          conversationId: conversation.id,
          customerId: conversation.customerId ?? ctx.customerId ?? undefined,
        });
        return { conversationId: conversation.id, status: conversation.status, handoff: true };
      }

      case "communication.send": {
        const { conversationEngine } = await import("../modules/channels/engine.js");
        const conversation = await conversations.get(tenantId, args.conversationId as string);
        const account = await channelRepo.findActiveByChannel(tenantId, conversation.channel);
        if (!account) {
          throw new AppError("NOT_FOUND", `No active ${conversation.channel} channel account`, 404);
        }
        const message = await conversationEngine.sendOutbound(
          tenantId,
          account.id,
          conversation.id,
          args.text as string
        );
        return { messageId: message.id, conversationId: conversation.id, sent: true };
      }

      default:
        throw new AppError("BAD_REQUEST", `Unhandled tool: ${toolName}`, 400);
    }
  }
}

export const businessToolExecutor = new BusinessToolExecutor();

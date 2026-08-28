import { randomUUID } from "node:crypto";
import { loadConfig } from "@ai-business-saas/config";
import type { CreatePaymentInput } from "@ai-business-saas/validation";
import { PaymentRepository } from "./repository.js";
import { OrderRepository } from "../orders/repository.js";
import { getPaymentProvider } from "./providers/index.js";
import { JobService } from "../jobs/service.js";
import { workflowService } from "../workflows/service.js";
import { AppError } from "../../shared/utils.js";

const repo = new PaymentRepository();
const orderRepo = new OrderRepository();
const jobService = new JobService();

export class PaymentService {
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

  async get(tenantId: string, paymentId: string) {
    const payment = await repo.findById(tenantId, paymentId);
    if (!payment) throw new AppError("NOT_FOUND", "Payment not found", 404);
    return payment;
  }

  async create(tenantId: string, input: CreatePaymentInput, idempotencyKey?: string) {
    const key = input.idempotencyKey ?? idempotencyKey ?? randomUUID();
    const existing = await repo.findByIdempotencyKey(tenantId, key);
    if (existing) return existing;

    const order = await orderRepo.findById(tenantId, input.orderId);
    if (!order) throw new AppError("NOT_FOUND", "Order not found", 404);
    if (order.paymentStatus === "paid") {
      throw new AppError("BAD_REQUEST", "Order is already paid", 400);
    }
    if (order.status === "cancelled") {
      throw new AppError("BAD_REQUEST", "Cannot pay for a cancelled order", 400);
    }

    const config = loadConfig();
    const providerName = input.provider ?? config.payment.defaultProvider;
    const provider = getPaymentProvider(providerName);

    const paymentId = randomUUID();
    const linkResult = await provider.createPaymentLink({
      paymentId,
      orderId: order.id,
      orderNumber: order.orderNumber,
      amount: order.total,
      currency: order.currency,
      description: `Payment for order ${order.orderNumber}`,
      returnUrl: input.returnUrl,
    });

    const payment = await repo.create({
      id: paymentId,
      tenantId,
      orderId: order.id,
      customerId: order.customerId ?? undefined,
      provider: providerName,
      providerPaymentId: linkResult.providerPaymentId,
      amount: order.total,
      currency: order.currency,
      paymentLinkUrl: linkResult.paymentLinkUrl,
      idempotencyKey: key,
      expiresAt: linkResult.expiresAt,
    });

    if (!payment) throw new AppError("CREATE_FAILED", "Failed to create payment", 500);
    return payment;
  }

  async handleWebhook(providerName: string, rawBody: string, signature: string) {
    const config = loadConfig();
    const provider = getPaymentProvider(providerName);

    const secret =
      providerName === "mock"
        ? config.payment.mockWebhookSecret
        : providerName === "razorpay"
          ? config.payment.razorpay.webhookSecret ?? ""
          : config.payment.mockWebhookSecret;

    if (!secret) {
      throw new AppError("CONFIG_ERROR", `Webhook secret not configured for provider: ${providerName}`, 500);
    }

    if (!provider.verifyWebhookSignature(rawBody, signature, secret)) {
      throw new AppError("INVALID_SIGNATURE", "Webhook signature verification failed", 401);
    }

    const payload = JSON.parse(rawBody) as unknown;
    const event = provider.parseWebhookEvent(payload);

    const existingWebhook = await repo.findWebhookByEvent(providerName, event.providerEventId);
    if (existingWebhook) {
      return { processed: false, reason: "duplicate" };
    }

    const payment = await repo.findByIdGlobal(event.paymentId);
    if (!payment) {
      throw new AppError("NOT_FOUND", "Payment not found", 404);
    }

    if (payment.status === "succeeded") {
      await repo.createWebhook({
        id: randomUUID(),
        tenantId: payment.tenantId,
        provider: providerName,
        eventType: event.eventType,
        providerEventId: event.providerEventId,
        paymentId: payment.id,
        payload,
        signature,
        status: "ignored",
      });
      return { processed: false, reason: "already_paid" };
    }

    if (event.amount !== payment.amount || event.currency !== payment.currency) {
      await repo.createWebhook({
        id: randomUUID(),
        tenantId: payment.tenantId,
        provider: providerName,
        eventType: event.eventType,
        providerEventId: event.providerEventId,
        paymentId: payment.id,
        payload,
        signature,
        status: "failed",
        errorMessage: "Amount or currency mismatch",
      });
      throw new AppError("PAYMENT_MISMATCH", "Payment amount or currency mismatch", 400);
    }

    if (event.status === "succeeded") {
      await repo.updateStatus(payment.tenantId, payment.id, {
        status: "succeeded",
        providerPaymentId: event.providerPaymentId,
        paidAt: new Date(),
      });

      await repo.createTransaction({
        id: randomUUID(),
        tenantId: payment.tenantId,
        paymentId: payment.id,
        type: "charge",
        amount: payment.amount,
        currency: payment.currency,
        status: "succeeded",
        providerTransactionId: event.providerEventId,
      });

      await repo.markOrderPaid(payment.tenantId, payment.orderId);

      await jobService.enqueue(payment.tenantId, "invoice.generate", { orderId: payment.orderId });
      await jobService.enqueue(payment.tenantId, "shipment.create", { orderId: payment.orderId });

      workflowService.dispatch(payment.tenantId, "order.paid", {
        orderId: payment.orderId,
        customerId: payment.customerId ?? undefined,
        paymentId: payment.id,
      }).catch(() => {});

      await repo.createWebhook({
        id: randomUUID(),
        tenantId: payment.tenantId,
        provider: providerName,
        eventType: event.eventType,
        providerEventId: event.providerEventId,
        paymentId: payment.id,
        payload,
        signature,
        status: "processed",
      });

      return { processed: true, paymentId: payment.id, orderId: payment.orderId };
    }

    await repo.updateStatus(payment.tenantId, payment.id, {
      status: event.status === "cancelled" ? "cancelled" : "failed",
      providerPaymentId: event.providerPaymentId,
    });

    await repo.createWebhook({
      id: randomUUID(),
      tenantId: payment.tenantId,
      provider: providerName,
      eventType: event.eventType,
      providerEventId: event.providerEventId,
      paymentId: payment.id,
      payload,
      signature,
      status: "processed",
    });

    return { processed: true, paymentId: payment.id, status: event.status };
  }

  async simulatePayment(tenantId: string, paymentId: string) {
    const config = loadConfig();
    if (config.api.nodeEnv === "production") {
      throw new AppError("FORBIDDEN", "Payment simulation is disabled in production", 403);
    }

    const payment = await this.get(tenantId, paymentId);
    const payload = JSON.stringify({
      eventId: randomUUID(),
      eventType: "payment.succeeded",
      paymentId: payment.id,
      status: "succeeded",
      amount: payment.amount,
      currency: payment.currency,
    });

    const { createHmac } = await import("node:crypto");
    const signature = createHmac("sha256", config.payment.mockWebhookSecret)
      .update(payload)
      .digest("hex");

    return this.handleWebhook("mock", payload, signature);
  }

  getMockCheckoutInfo(paymentId: string) {
    return repo.findByIdGlobal(paymentId);
  }
}

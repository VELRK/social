import { randomUUID } from "node:crypto";
import type { BackgroundJobType } from "@ai-business-saas/shared-types";
import { JobRepository } from "./repository.js";
import { InvoiceService } from "../invoices/service.js";
import { ShipmentService } from "../shipments/service.js";
import { AppError } from "../../shared/utils.js";
import { createLogger } from "@ai-business-saas/logger";

const log = createLogger({ module: "jobs" });
const repo = new JobRepository();
const invoiceService = new InvoiceService();
const shipmentService = new ShipmentService();

export class JobService {
  async list(tenantId: string, opts: {
    status?: string;
    jobType?: string;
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

  async get(tenantId: string, jobId: string) {
    const job = await repo.findById(tenantId, jobId);
    if (!job) throw new AppError("NOT_FOUND", "Job not found", 404);
    return job;
  }

  async enqueue(tenantId: string, jobType: BackgroundJobType, payload: Record<string, unknown>) {
    const id = randomUUID();
    const job = await repo.create({ id, tenantId, jobType, payload });
    if (!job) throw new AppError("CREATE_FAILED", "Failed to enqueue job", 500);

    try {
      await this.processJob(job.id, tenantId, jobType, payload);
      await repo.markCompleted(job.id);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await repo.markFailed(job.id, message);
      log.error("Job failed", { jobId: job.id, jobType, error: message });
    }

    return repo.findById(tenantId, job.id);
  }

  async retry(tenantId: string, jobId: string) {
    const job = await this.get(tenantId, jobId);
    if (job.status === "completed") {
      throw new AppError("BAD_REQUEST", "Job already completed", 400);
    }
    if (job.attempts >= job.maxAttempts) {
      throw new AppError("BAD_REQUEST", "Max retry attempts reached", 400);
    }

    await repo.resetForRetry(jobId);

    try {
      await this.processJob(job.id, tenantId, job.jobType, job.payload);
      await repo.markCompleted(job.id);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await repo.markFailed(job.id, message);
      throw new AppError("JOB_FAILED", message, 500);
    }

    return this.get(tenantId, jobId);
  }

  private async processJob(
    jobId: string,
    tenantId: string,
    jobType: BackgroundJobType,
    payload: Record<string, unknown>
  ) {
    await repo.markProcessing(jobId);

    switch (jobType) {
      case "invoice.generate": {
        const orderId = String(payload.orderId ?? "");
        if (!orderId) throw new Error("Missing orderId in job payload");
        await invoiceService.generate(tenantId, { orderId });
        break;
      }
      case "shipment.create": {
        const orderId = String(payload.orderId ?? "");
        if (!orderId) throw new Error("Missing orderId in job payload");
        await shipmentService.createFromOrder(tenantId, orderId);
        break;
      }
      default:
        throw new Error(`Unknown job type: ${jobType}`);
    }
  }
}

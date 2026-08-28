import { randomUUID } from "node:crypto";
import type { CreateLeadInput, UpdateLeadInput } from "@ai-business-saas/validation";
import { LeadRepository } from "./repository.js";
import { leadEngine } from "./engine.js";
import { AppError } from "../../shared/utils.js";
import { workflowService } from "../workflows/service.js";

const repo = new LeadRepository();

export class LeadService {
  async list(tenantId: string, opts: { q?: string; status?: string; page: number; limit: number }) {
    const { items, total } = await repo.search(tenantId, opts);
    return {
      items,
      meta: { page: opts.page, limit: opts.limit, total, totalPages: Math.ceil(total / opts.limit) },
    };
  }

  async get(tenantId: string, leadId: string) {
    const lead = await repo.findById(tenantId, leadId);
    if (!lead) throw new AppError("NOT_FOUND", "Lead not found", 404);
    return lead;
  }

  async create(tenantId: string, input: CreateLeadInput) {
    const id = randomUUID();
    const lead = await repo.create(tenantId, { id, ...input });
    if (!lead) throw new AppError("CREATE_FAILED", "Failed to create lead", 500);

    workflowService.dispatch(tenantId, "lead.created", {
      leadId: lead.id,
      email: lead.email,
      phone: lead.phone,
    }).catch(() => {});

    return lead;
  }

  async update(tenantId: string, leadId: string, input: UpdateLeadInput) {
    const existing = await repo.findById(tenantId, leadId);
    if (!existing) throw new AppError("NOT_FOUND", "Lead not found", 404);
    const updated = await repo.update(tenantId, leadId, input);
    if (!updated) throw new AppError("NOT_FOUND", "Lead not found", 404);
    return updated;
  }

  async listSources(tenantId: string) {
    return repo.listSources(tenantId);
  }

  async createSource(tenantId: string, input: { name: string; code: string }) {
    const id = randomUUID();
    const source = await repo.createSource(tenantId, { id, ...input });
    if (!source) throw new AppError("CREATE_FAILED", "Failed to create lead source", 500);
    return source;
  }

  async qualify(tenantId: string, leadId: string, status: "contacted" | "qualified" | "converted" | "lost", notes?: string) {
    const updated = await leadEngine.qualify(tenantId, leadId, status, notes);
    if (!updated) throw new AppError("NOT_FOUND", "Lead not found", 404);
    return updated;
  }
}

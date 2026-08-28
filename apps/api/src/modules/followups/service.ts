import { randomUUID } from "node:crypto";
import type { CreateFollowupInput, UpdateFollowupInput } from "@ai-business-saas/validation";
import { FollowupRepository } from "./repository.js";
import { AppError } from "../../shared/utils.js";

const repo = new FollowupRepository();

export class FollowupService {
  async list(tenantId: string, opts: { status?: string; page: number; limit: number }) {
    const { items, total } = await repo.search(tenantId, opts);
    return {
      items,
      meta: { page: opts.page, limit: opts.limit, total, totalPages: Math.ceil(total / opts.limit) },
    };
  }

  async get(tenantId: string, followupId: string) {
    const followup = await repo.findById(tenantId, followupId);
    if (!followup) throw new AppError("NOT_FOUND", "Follow-up not found", 404);
    return followup;
  }

  async create(tenantId: string, input: CreateFollowupInput) {
    const id = randomUUID();
    const followup = await repo.create(tenantId, {
      id,
      ...input,
      scheduledAt: new Date(input.scheduledAt),
    });
    if (!followup) throw new AppError("CREATE_FAILED", "Failed to create follow-up", 500);
    return followup;
  }

  async update(tenantId: string, followupId: string, input: UpdateFollowupInput) {
    const existing = await repo.findById(tenantId, followupId);
    if (!existing) throw new AppError("NOT_FOUND", "Follow-up not found", 404);

    const updateData: Record<string, unknown> = { ...input };
    if (input.scheduledAt) updateData.scheduledAt = new Date(input.scheduledAt);

    const updated = await repo.update(tenantId, followupId, updateData);
    if (!updated) throw new AppError("NOT_FOUND", "Follow-up not found", 404);
    return updated;
  }
}

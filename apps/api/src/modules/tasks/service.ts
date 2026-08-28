import { randomUUID } from "node:crypto";
import type { CreateTaskInput, UpdateTaskInput } from "@ai-business-saas/validation";
import { TaskRepository } from "./repository.js";
import { AppError } from "../../shared/utils.js";

const repo = new TaskRepository();

export class TaskService {
  async list(tenantId: string, opts: { status?: string; assignedUserId?: string; page: number; limit: number }) {
    const { items, total } = await repo.search(tenantId, opts);
    return {
      items,
      meta: { page: opts.page, limit: opts.limit, total, totalPages: Math.ceil(total / opts.limit) },
    };
  }

  async get(tenantId: string, taskId: string) {
    const task = await repo.findById(tenantId, taskId);
    if (!task) throw new AppError("NOT_FOUND", "Task not found", 404);
    return task;
  }

  async create(tenantId: string, input: CreateTaskInput) {
    const id = randomUUID();
    const task = await repo.create(tenantId, {
      id,
      ...input,
      dueAt: input.dueAt ? new Date(input.dueAt) : undefined,
    });
    if (!task) throw new AppError("CREATE_FAILED", "Failed to create task", 500);
    return task;
  }

  async update(tenantId: string, taskId: string, input: UpdateTaskInput) {
    const existing = await repo.findById(tenantId, taskId);
    if (!existing) throw new AppError("NOT_FOUND", "Task not found", 404);

    const updateData: Record<string, unknown> = { ...input };
    if (input.dueAt !== undefined) {
      updateData.dueAt = input.dueAt ? new Date(input.dueAt) : null;
    }

    const updated = await repo.update(tenantId, taskId, updateData);
    if (!updated) throw new AppError("NOT_FOUND", "Task not found", 404);
    return updated;
  }
}

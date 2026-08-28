import { randomUUID } from "node:crypto";
import type {
  CreateConversationInput,
  UpdateConversationInput,
  CreateMessageInput,
} from "@ai-business-saas/validation";
import { ConversationRepository } from "./repository.js";
import { AppError } from "../../shared/utils.js";

const repo = new ConversationRepository();

export class ConversationService {
  async list(tenantId: string, opts: {
    status?: string;
    channel?: string;
    customerId?: string;
    page: number;
    limit: number;
  }) {
    const { items, total } = await repo.search(tenantId, opts);
    return {
      items,
      meta: { page: opts.page, limit: opts.limit, total, totalPages: Math.ceil(total / opts.limit) },
    };
  }

  async get(tenantId: string, conversationId: string) {
    const conversation = await repo.findById(tenantId, conversationId);
    if (!conversation) throw new AppError("NOT_FOUND", "Conversation not found", 404);

    const messages = await repo.getMessages(tenantId, conversationId);
    return { ...conversation, messages };
  }

  async create(tenantId: string, input: CreateConversationInput) {
    const id = randomUUID();
    const conversation = await repo.create(tenantId, { id, ...input });
    if (!conversation) throw new AppError("CREATE_FAILED", "Failed to create conversation", 500);
    return conversation;
  }

  async update(tenantId: string, conversationId: string, input: UpdateConversationInput) {
    const existing = await repo.findById(tenantId, conversationId);
    if (!existing) throw new AppError("NOT_FOUND", "Conversation not found", 404);
    const updated = await repo.update(tenantId, conversationId, input);
    if (!updated) throw new AppError("NOT_FOUND", "Conversation not found", 404);
    return updated;
  }

  async addMessage(
    tenantId: string,
    conversationId: string,
    input: CreateMessageInput,
    senderId?: string
  ) {
    const conversation = await repo.findById(tenantId, conversationId);
    if (!conversation) throw new AppError("NOT_FOUND", "Conversation not found", 404);

    const message = await repo.addMessage(tenantId, {
      id: randomUUID(),
      conversationId,
      senderType: input.senderType,
      senderId,
      direction: input.direction,
      content: input.content,
      channelMessageId: input.channelMessageId,
    });

    if (!message) throw new AppError("CREATE_FAILED", "Failed to create message", 500);
    return message;
  }

  async getHistory(tenantId: string, conversationId: string) {
    const conversation = await repo.findById(tenantId, conversationId);
    if (!conversation) throw new AppError("NOT_FOUND", "Conversation not found", 404);
    return repo.getMessages(tenantId, conversationId, 100);
  }
}

import { randomUUID } from "node:crypto";
import { getChannelAdapter } from "@ai-business-saas/channel-core";
import type { UnifiedMessage, ChannelProcessResult } from "@ai-business-saas/shared-types";
import { ChannelRepository } from "./repository.js";
import { ConversationRepository } from "../conversations/repository.js";
import { CustomerRepository } from "../customers/repository.js";
import { workflowService } from "../workflows/service.js";
import { leadEngine } from "../leads/engine.js";
import { detectIntent } from "@ai-business-saas/ai-core";
import { AppError } from "../../shared/utils.js";
import type { AIService } from "../ai/service.js";

const channelRepo = new ChannelRepository();
const conversationRepo = new ConversationRepository();
const customerRepo = new CustomerRepository();

async function getAIService(): Promise<AIService> {
  const { AIService: Service } = await import("../ai/service.js");
  return new Service();
}

export class ConversationEngine {
  async processInbound(
    message: UnifiedMessage,
    channelAccountId: string,
    options?: { skipIdempotency?: boolean }
  ): Promise<ChannelProcessResult> {
    const account = await channelRepo.findById(message.tenantId, channelAccountId);
    if (!account) throw new AppError("NOT_FOUND", "Channel account not found", 404);
    if (account.status !== "active") {
      throw new AppError("BAD_REQUEST", "Channel account is not active", 400);
    }

    const eventId = message.externalEventId ?? message.externalMessageId;
    if (!options?.skipIdempotency) {
      const existingEvent = await channelRepo.findWebhookEvent(
        message.tenantId,
        channelAccountId,
        eventId
      );
      if (existingEvent?.status === "processed") {
        const conversation = await conversationRepo.findByExternal(
          message.tenantId,
          message.channel,
          message.externalConversationId
        );
        return {
          conversationId: conversation?.id ?? "",
          messageId: message.externalMessageId,
          customerId: conversation?.customerId ?? null,
        };
      }
    }

    const existingMessage = await conversationRepo.findMessageByChannelId(
      message.tenantId,
      message.externalMessageId
    );
    if (existingMessage) {
      await channelRepo.recordWebhookEvent({
        id: randomUUID(),
        tenantId: message.tenantId,
        channelAccountId,
        externalEventId: eventId,
        eventType: "message",
        status: "ignored",
      });
      return {
        conversationId: existingMessage.conversationId,
        messageId: existingMessage.id,
        customerId: null,
      };
    }

    let customerId: string | null = null;
    if (message.externalUserId) {
      const existingCustomer = await customerRepo.findByIdentity(
        message.tenantId,
        message.channel,
        message.externalUserId
      );
      if (existingCustomer) {
        customerId = existingCustomer.id;
      } else {
        const newCustomerId = randomUUID();
        await customerRepo.create(message.tenantId, {
          id: newCustomerId,
          firstName: message.displayName ?? "Visitor",
          notes: `Auto-created from ${message.channel}`,
        });
        await customerRepo.addIdentity(message.tenantId, {
          id: randomUUID(),
          customerId: newCustomerId,
          channel: message.channel,
          externalId: message.externalUserId,
          displayName: message.displayName,
        });
        customerId = newCustomerId;
      }
    }

    let conversation = await conversationRepo.findByExternal(
      message.tenantId,
      message.channel,
      message.externalConversationId
    );

    if (!conversation) {
      const conversationId = randomUUID();
      conversation = await conversationRepo.create(message.tenantId, {
        id: conversationId,
        customerId: customerId ?? undefined,
        channel: message.channel,
        externalConversationId: message.externalConversationId,
      });
    } else if (customerId && !conversation.customerId) {
      await conversationRepo.update(message.tenantId, conversation.id, { customerId });
      conversation = { ...conversation, customerId };
    }

    if (!conversation) throw new AppError("CREATE_FAILED", "Failed to resolve conversation", 500);

    const savedMessage = await conversationRepo.addMessage(message.tenantId, {
      id: randomUUID(),
      conversationId: conversation.id,
      senderType: "customer",
      direction: "inbound",
      content: message.text ?? "",
      channelMessageId: message.externalMessageId,
    });
    if (!savedMessage) throw new AppError("CREATE_FAILED", "Failed to save message", 500);

    const intentResult = message.text ? detectIntent(message.text) : null;

    await leadEngine.processInbound({
      tenantId: message.tenantId,
      message,
      customerId,
      conversationId: conversation.id,
      intent: intentResult?.intent,
    });

    const triggerContext = {
      channel: message.channel,
      conversationId: conversation.id,
      customerId: customerId ?? undefined,
      messageText: message.text,
      intent: intentResult?.intent,
    };

    workflowService.dispatch(message.tenantId, "message.received", triggerContext).catch(() => {});

    const handoffKeywords = /\b(human|agent|representative|talk to someone|real person)\b/i;
    if (intentResult?.intent === "human_request" || (message.text && handoffKeywords.test(message.text))) {
      workflowService.dispatch(message.tenantId, "conversation.handoff", triggerContext).catch(() => {});
    }

    let aiReply: string | undefined;
    let aiSessionId: string | undefined;

    if (account.config?.autoReply && conversation.status === "open" && message.text) {
      try {
        const aiService = await getAIService();
        const session = await aiService.createSession(message.tenantId, {
          conversationId: conversation.id,
          customerId: customerId ?? undefined,
          channel: message.channel,
        });
        aiSessionId = session.id;
        const chatResult = await aiService.sendMessage(message.tenantId, session.id, {
          content: message.text,
        });
        aiReply = chatResult.assistantMessage.content;

        await conversationRepo.addMessage(message.tenantId, {
          id: randomUUID(),
          conversationId: conversation.id,
          senderType: "ai",
          direction: "outbound",
          content: aiReply,
        });
      } catch {
        // AI failure should not fail inbound processing
      }
    }

    await channelRepo.recordWebhookEvent({
      id: randomUUID(),
      tenantId: message.tenantId,
      channelAccountId,
      externalEventId: eventId,
      eventType: "message",
      status: "processed",
    });

    return {
      conversationId: conversation.id,
      messageId: savedMessage.id,
      customerId,
      aiReply,
      aiSessionId,
    };
  }

  async sendOutbound(
    tenantId: string,
    channelAccountId: string,
    conversationId: string,
    text: string
  ) {
    const account = await channelRepo.findById(tenantId, channelAccountId);
    if (!account) throw new AppError("NOT_FOUND", "Channel account not found", 404);

    const conversation = await conversationRepo.findById(tenantId, conversationId);
    if (!conversation) throw new AppError("NOT_FOUND", "Conversation not found", 404);

    const message = await conversationRepo.addMessage(tenantId, {
      id: randomUUID(),
      conversationId,
      senderType: "user",
      direction: "outbound",
      content: text,
    });
    if (!message) throw new AppError("CREATE_FAILED", "Failed to send message", 500);

    if (conversation.externalConversationId) {
      const adapter = getChannelAdapter(conversation.channel);
      const outbound = {
        text,
        externalConversationId: conversation.externalConversationId,
        externalUserId: conversation.externalConversationId,
      };

      if (adapter.sendMessage) {
        await adapter.sendMessage(outbound, {
          tenantId,
          channelAccountId: account.id,
          config: account.config,
        });
      } else {
        adapter.formatOutbound(outbound);
      }
    }

    return message;
  }
}

export const conversationEngine = new ConversationEngine();

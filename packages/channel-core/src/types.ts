import type { ChannelType, UnifiedMessage, ChannelAccountConfig } from "@ai-business-saas/shared-types";

export interface ChannelAdapterContext {
  tenantId: string;
  channelAccountId: string;
  webhookSecret?: string | null;
  config?: ChannelAccountConfig | null;
}

export interface OutboundChannelMessage {
  text: string;
  externalConversationId: string;
  externalUserId?: string;
  externalMessageId?: string;
}

export interface SendMessageResult {
  externalMessageId?: string;
}

export interface ChannelAdapter {
  readonly channel: ChannelType;
  verifyWebhook?(signature: string, rawBody: string, secret: string): boolean;
  parseInbound(payload: unknown, ctx: ChannelAdapterContext): UnifiedMessage[];
  formatOutbound(message: OutboundChannelMessage): unknown;
  sendMessage?(message: OutboundChannelMessage, ctx: ChannelAdapterContext): Promise<SendMessageResult>;
}

export interface MockChannelPayload {
  eventId: string;
  conversationId: string;
  messageId: string;
  userId: string;
  userName?: string;
  text: string;
  timestamp?: string;
  interactionType?: "comment" | "dm" | "message";
}

export function isMockChannelPayload(payload: unknown): payload is MockChannelPayload {
  if (!payload || typeof payload !== "object") return false;
  const p = payload as Record<string, unknown>;
  return (
    typeof p.eventId === "string" &&
    typeof p.conversationId === "string" &&
    typeof p.messageId === "string" &&
    typeof p.userId === "string" &&
    typeof p.text === "string"
  );
}

export function parseMockPayload(
  channel: ChannelType,
  payload: MockChannelPayload,
  ctx: ChannelAdapterContext
): UnifiedMessage[] {
  return [
    {
      tenantId: ctx.tenantId,
      channel,
      externalConversationId: payload.conversationId,
      externalMessageId: payload.messageId,
      externalUserId: payload.userId,
      externalEventId: payload.eventId,
      displayName: payload.userName,
      text: payload.text,
      interactionType: payload.interactionType,
      timestamp: payload.timestamp ? new Date(payload.timestamp) : new Date(),
    },
  ];
}

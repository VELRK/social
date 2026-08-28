import { createHmac, timingSafeEqual } from "node:crypto";
import type { ChannelType } from "@ai-business-saas/shared-types";
import type { ChannelAdapter, ChannelAdapterContext, OutboundChannelMessage } from "./types.js";
import { isMockChannelPayload, parseMockPayload } from "./types.js";
import { whatsappCloudAdapter } from "./whatsapp-cloud.adapter.js";
import { instagramMetaAdapter, facebookMetaAdapter } from "./meta-messaging.adapter.js";
function mockVerify(signature: string, rawBody: string, secret: string): boolean {
  if (!signature || !secret) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  } catch {
    return false;
  }
}

function createSocialAdapter(channel: ChannelType): ChannelAdapter {
  return {
    channel,
    verifyWebhook: mockVerify,
    parseInbound(payload, ctx) {
      if (!isMockChannelPayload(payload)) {
        throw new Error(`Invalid ${channel} webhook payload`);
      }
      return parseMockPayload(channel, payload, ctx);
    },
    formatOutbound(message: OutboundChannelMessage) {
      return {
        channel,
        conversationId: message.externalConversationId,
        messageId: message.externalMessageId ?? `out-${Date.now()}`,
        userId: message.externalUserId,
        text: message.text,
      };
    },
  };
}

export const whatsappAdapter: ChannelAdapter = whatsappCloudAdapter;
export const instagramAdapter: ChannelAdapter = instagramMetaAdapter;
export const facebookAdapter: ChannelAdapter = facebookMetaAdapter;
export const youtubeAdapter: ChannelAdapter = createSocialAdapter("youtube");

export const websiteAdapter: ChannelAdapter = {
  channel: "website",
  parseInbound(payload, ctx) {
    const p = payload as Record<string, unknown>;
    if (
      typeof p.conversationId !== "string" ||
      typeof p.messageId !== "string" ||
      typeof p.visitorId !== "string" ||
      typeof p.text !== "string"
    ) {
      throw new Error("Invalid website message payload");
    }
    return [
      {
        tenantId: ctx.tenantId,
        channel: "website",
        externalConversationId: p.conversationId,
        externalMessageId: p.messageId,
        externalUserId: p.visitorId,
        externalEventId: p.messageId,
        displayName: typeof p.displayName === "string" ? p.displayName : undefined,
        text: p.text,
        timestamp: new Date(),
      },
    ];
  },
  formatOutbound(message: OutboundChannelMessage) {
    return {
      conversationId: message.externalConversationId,
      messageId: message.externalMessageId ?? `out-${Date.now()}`,
      text: message.text,
    };
  },
};

const ADAPTERS: Record<ChannelType, ChannelAdapter> = {
  whatsapp: whatsappAdapter,
  instagram: instagramAdapter,
  facebook: facebookAdapter,
  youtube: youtubeAdapter,
  website: websiteAdapter,
  mobile: websiteAdapter,
  voice: websiteAdapter,
};

export function getChannelAdapter(channel: ChannelType): ChannelAdapter {
  const adapter = ADAPTERS[channel];
  if (!adapter) throw new Error(`No adapter for channel: ${channel}`);
  return adapter;
}

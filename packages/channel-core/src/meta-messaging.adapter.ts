import type { ChannelType, UnifiedMessage } from "@ai-business-saas/shared-types";
import type { ChannelAdapter, ChannelAdapterContext, OutboundChannelMessage } from "./types.js";
import { isMockChannelPayload, parseMockPayload } from "./types.js";
import { GRAPH_API_VERSION, verifyMetaSignature } from "./meta-graph.utils.js";

interface MetaMessagingEvent {
  sender?: { id?: string };
  recipient?: { id?: string };
  timestamp?: number;
  message?: {
    mid?: string;
    text?: string;
  };
}

interface MetaPageWebhookBody {
  object?: string;
  entry?: Array<{
    id?: string;
    time?: number;
    messaging?: MetaMessagingEvent[];
    changes?: Array<{
      field?: string;
      value?: {
        form_id?: string;
        leadgen_id?: string;
        page_id?: string;
        created_time?: number;
        field_data?: Array<{ name?: string; values?: string[] }>;
      };
    }>;
  }>;
}

function isMetaPagePayload(payload: unknown): payload is MetaPageWebhookBody {
  if (!payload || typeof payload !== "object") return false;
  const p = payload as MetaPageWebhookBody;
  return p.object === "page" && Array.isArray(p.entry);
}

function getMetaConfig(ctx: ChannelAdapterContext) {
  return ctx.config?.meta;
}

function parsePageMessaging(
  channel: ChannelType,
  payload: MetaPageWebhookBody,
  ctx: ChannelAdapterContext
): UnifiedMessage[] {
  const messages: UnifiedMessage[] = [];

  for (const entry of payload.entry ?? []) {
    for (const event of entry.messaging ?? []) {
      const text = event.message?.text;
      const mid = event.message?.mid;
      const senderId = event.sender?.id;
      if (!text || !mid || !senderId) continue;

      messages.push({
        tenantId: ctx.tenantId,
        channel,
        externalConversationId: senderId,
        externalMessageId: mid,
        externalUserId: senderId,
        externalEventId: mid,
        text,
        interactionType: channel === "instagram" ? "dm" : "message",
        timestamp: event.timestamp ? new Date(event.timestamp) : new Date(),
      });
    }

    for (const change of entry.changes ?? []) {
      if (change.field !== "leadgen") continue;
      const value = change.value;
      if (!value?.leadgen_id) continue;

      const fields = value.field_data ?? [];
      const nameField = fields.find((f) => /full.?name|name/i.test(f.name ?? ""));
      const phoneField = fields.find((f) => /phone/i.test(f.name ?? ""));
      const emailField = fields.find((f) => /email/i.test(f.name ?? ""));

      const displayName = nameField?.values?.[0] ?? "Meta Lead";
      const phone = phoneField?.values?.[0];
      const email = emailField?.values?.[0];
      const summary = [displayName, phone, email].filter(Boolean).join(" · ");

      messages.push({
        tenantId: ctx.tenantId,
        channel: "facebook",
        externalConversationId: value.leadgen_id,
        externalMessageId: value.leadgen_id,
        externalUserId: value.leadgen_id,
        externalEventId: value.leadgen_id,
        displayName,
        text: summary || `New Meta Lead Ads submission (form ${value.form_id ?? "unknown"})`,
        interactionType: "message",
        timestamp: value.created_time ? new Date(value.created_time * 1000) : new Date(),
      });
    }
  }

  return messages;
}

async function sendPageMessage(
  pageId: string,
  accessToken: string,
  recipientId: string,
  text: string
): Promise<{ messageId: string }> {
  const url = `https://graph.facebook.com/${GRAPH_API_VERSION}/${pageId}/messages`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      recipient: { id: recipientId },
      messaging_type: "RESPONSE",
      message: { text },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Meta send failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as { message_id?: string };
  return { messageId: data.message_id ?? `meta-out-${Date.now()}` };
}

function createMetaMessagingAdapter(channel: "instagram" | "facebook"): ChannelAdapter {
  return {
    channel,

    verifyWebhook(signature: string, rawBody: string, secret: string) {
      if (signature.startsWith("sha256=")) {
        return verifyMetaSignature(signature, rawBody, secret);
      }
      return false;
    },

    parseInbound(payload, ctx) {
      if (isMetaPagePayload(payload)) {
        const parsed = parsePageMessaging(channel, payload, ctx);
        if (parsed.length > 0) return parsed;
        return [];
      }
      if (isMockChannelPayload(payload)) {
        return parseMockPayload(channel, payload, ctx);
      }
      throw new Error(`Invalid ${channel} webhook payload`);
    },

    formatOutbound(message: OutboundChannelMessage) {
      return {
        recipient: { id: message.externalConversationId },
        message: { text: message.text },
      };
    },

    async sendMessage(message: OutboundChannelMessage, ctx: ChannelAdapterContext) {
      const meta = getMetaConfig(ctx);
      const pageId = meta?.pageId;
      const accessToken = meta?.accessToken;
      if (!pageId || !accessToken) {
        throw new Error(`${channel} Meta credentials not configured on channel account`);
      }

      const to = message.externalUserId ?? message.externalConversationId;
      const result = await sendPageMessage(pageId, accessToken, to, message.text);
      return { externalMessageId: result.messageId };
    },
  };
}

export const instagramMetaAdapter: ChannelAdapter = createMetaMessagingAdapter("instagram");
export const facebookMetaAdapter: ChannelAdapter = createMetaMessagingAdapter("facebook");

export { isMetaPagePayload };

import { createHmac, timingSafeEqual } from "node:crypto";
import type { UnifiedMessage } from "@ai-business-saas/shared-types";
import type { ChannelAdapter, ChannelAdapterContext, OutboundChannelMessage } from "./types.js";
import { isMockChannelPayload, parseMockPayload } from "./types.js";
import { GRAPH_API_VERSION, verifyMetaSignature } from "./meta-graph.utils.js";

interface MetaWebhookBody {
  object?: string;
  entry?: Array<{
    id?: string;
    changes?: Array<{
      field?: string;
      value?: {
        messaging_product?: string;
        metadata?: { phone_number_id?: string; display_phone_number?: string };
        contacts?: Array<{ profile?: { name?: string }; wa_id?: string }>;
        messages?: Array<{
          from: string;
          id: string;
          timestamp: string;
          type: string;
          text?: { body?: string };
        }>;
        statuses?: unknown[];
      };
    }>;
  }>;
}

function isMetaWhatsAppPayload(payload: unknown): payload is MetaWebhookBody {
  if (!payload || typeof payload !== "object") return false;
  const p = payload as MetaWebhookBody;
  return p.object === "whatsapp_business_account" && Array.isArray(p.entry);
}

function getWhatsAppConfig(ctx: ChannelAdapterContext) {
  return ctx.config?.whatsapp;
}

async function sendWhatsAppCloudMessage(
  phoneNumberId: string,
  accessToken: string,
  to: string,
  text: string
): Promise<{ messageId: string }> {
  const url = `https://graph.facebook.com/${GRAPH_API_VERSION}/${phoneNumberId}/messages`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: to.replace(/\D/g, ""),
      type: "text",
      text: { preview_url: false, body: text },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`WhatsApp send failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as { messages?: Array<{ id: string }> };
  const messageId = data.messages?.[0]?.id ?? `wa-out-${Date.now()}`;
  return { messageId };
}

export interface WhatsAppTemplateSendInput {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  templateName: string;
  language: string;
  bodyParams?: string[];
}

export async function sendWhatsAppTemplateMessage(
  input: WhatsAppTemplateSendInput
): Promise<{ messageId: string }> {
  const url = `https://graph.facebook.com/${GRAPH_API_VERSION}/${input.phoneNumberId}/messages`;
  const components =
    input.bodyParams && input.bodyParams.length > 0
      ? [
          {
            type: "body",
            parameters: input.bodyParams.map((text) => ({ type: "text", text })),
          },
        ]
      : undefined;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: input.to.replace(/\D/g, ""),
      type: "template",
      template: {
        name: input.templateName,
        language: { code: input.language },
        ...(components ? { components } : {}),
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`WhatsApp template send failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as { messages?: Array<{ id: string }> };
  return { messageId: data.messages?.[0]?.id ?? `wa-tpl-${Date.now()}` };
}

function parseMetaInbound(payload: MetaWebhookBody, ctx: ChannelAdapterContext): UnifiedMessage[] {
  const messages: UnifiedMessage[] = [];

  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      if (change.field !== "messages") continue;
      const value = change.value;
      if (!value?.messages?.length) continue;

      const contactName = value.contacts?.[0]?.profile?.name;

      for (const msg of value.messages) {
        if (msg.type !== "text" || !msg.text?.body) continue;

        messages.push({
          tenantId: ctx.tenantId,
          channel: "whatsapp",
          externalConversationId: msg.from,
          externalMessageId: msg.id,
          externalUserId: msg.from,
          externalEventId: msg.id,
          displayName: contactName,
          text: msg.text.body,
          interactionType: "message",
          timestamp: new Date(Number(msg.timestamp) * 1000),
        });
      }
    }
  }

  return messages;
}

export const whatsappCloudAdapter: ChannelAdapter = {
  channel: "whatsapp",

  verifyWebhook(signature: string, rawBody: string, secret: string) {
    if (signature.startsWith("sha256=")) {
      return verifyMetaSignature(signature, rawBody, secret);
    }
    const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
    try {
      return timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
    } catch {
      return false;
    }
  },

  parseInbound(payload, ctx) {
    if (isMetaWhatsAppPayload(payload)) {
      const parsed = parseMetaInbound(payload, ctx);
      if (parsed.length > 0) return parsed;
      return [];
    }
    if (isMockChannelPayload(payload)) {
      return parseMockPayload("whatsapp", payload, ctx);
    }
    throw new Error("Invalid WhatsApp webhook payload");
  },

  formatOutbound(message: OutboundChannelMessage) {
    return {
      to: message.externalConversationId,
      text: message.text,
    };
  },

  async sendMessage(message: OutboundChannelMessage, ctx: ChannelAdapterContext) {
    const wa = getWhatsAppConfig(ctx);
    if (!wa?.phoneNumberId || !wa.accessToken) {
      throw new Error("WhatsApp Cloud API credentials not configured on channel account");
    }

    const to = message.externalUserId ?? message.externalConversationId;
    const result = await sendWhatsAppCloudMessage(
      wa.phoneNumberId,
      wa.accessToken,
      to,
      message.text
    );
    return { externalMessageId: result.messageId };
  },
};

export function verifyWhatsAppHubChallenge(
  verifyToken: string | undefined,
  mode: string | undefined,
  token: string | undefined,
  challenge: string | undefined
): string | null {
  if (mode === "subscribe" && token && verifyToken && token === verifyToken && challenge) {
    return challenge;
  }
  return null;
}

export { isMetaWhatsAppPayload };

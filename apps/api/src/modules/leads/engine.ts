import { randomUUID } from "node:crypto";
import type { ChannelType, UnifiedMessage } from "@ai-business-saas/shared-types";
import type { IntentType } from "@ai-business-saas/ai-core";
import { LeadRepository } from "./repository.js";
import { ConversationRepository } from "../conversations/repository.js";
import { workflowService } from "../workflows/service.js";

const leadRepo = new LeadRepository();
const conversationRepo = new ConversationRepository();

const LEAD_SOURCE_CODES: Record<string, { name: string; code: string }> = {
  INSTAGRAM_COMMENT: { name: "Instagram Comment", code: "INSTAGRAM_COMMENT" },
  INSTAGRAM_DM: { name: "Instagram DM", code: "INSTAGRAM_DM" },
  FACEBOOK_COMMENT: { name: "Facebook Comment", code: "FACEBOOK_COMMENT" },
  FACEBOOK_MESSAGE: { name: "Facebook Message", code: "FACEBOOK_MESSAGE" },
  YOUTUBE_COMMENT: { name: "YouTube Comment", code: "YOUTUBE_COMMENT" },
  WHATSAPP: { name: "WhatsApp", code: "WHATSAPP" },
  WEBSITE: { name: "Website", code: "WEBSITE" },
  MOBILE_APP: { name: "Mobile App", code: "MOBILE_APP" },
  MANUAL: { name: "Manual", code: "MANUAL" },
  API: { name: "API", code: "API" },
};

export interface LeadEngineResult {
  leadId: string | null;
  created: boolean;
}

function resolveLeadSourceCode(channel: ChannelType, interactionType?: string): string {
  switch (channel) {
    case "instagram":
      return interactionType === "comment" ? "INSTAGRAM_COMMENT" : "INSTAGRAM_DM";
    case "facebook":
      return interactionType === "comment" ? "FACEBOOK_COMMENT" : "FACEBOOK_MESSAGE";
    case "youtube":
      return "YOUTUBE_COMMENT";
    case "whatsapp":
      return "WHATSAPP";
    case "website":
      return "WEBSITE";
    case "mobile":
      return "MOBILE_APP";
    default:
      return channel.toUpperCase();
  }
}

function intentToLeadStatus(intent: IntentType | undefined): string | undefined {
  switch (intent) {
    case "product_search":
    case "price_enquiry":
    case "stock_enquiry":
    case "lead":
      return "contacted";
    case "purchase_intent":
    case "payment":
    case "order_status":
      return "qualified";
    default:
      return undefined;
  }
}

export class LeadEngine {
  async processInbound(params: {
    tenantId: string;
    message: UnifiedMessage;
    customerId: string | null;
    conversationId: string;
    intent?: IntentType;
  }): Promise<LeadEngineResult> {
    const { tenantId, message, customerId, conversationId, intent } = params;

    if (!customerId) {
      return { leadId: null, created: false };
    }

    const sourceCode = resolveLeadSourceCode(message.channel, message.interactionType);
    const sourceId = await this.ensureLeadSource(tenantId, sourceCode);

    let lead = await leadRepo.findOpenByCustomer(tenantId, customerId);
    let created = false;

    if (!lead) {
      const leadId = randomUUID();
      lead = await leadRepo.create(tenantId, {
        id: leadId,
        customerId,
        sourceId,
        firstName: message.displayName ?? undefined,
        notes: `Auto-created from ${sourceCode}`,
        status: "new",
      });
      created = true;

      if (lead) {
        workflowService.dispatch(tenantId, "lead.created", {
          leadId: lead.id,
          customerId,
          conversationId,
          channel: message.channel,
          source: sourceCode,
        }).catch(() => {});
      }
    } else if (sourceId && !lead.sourceId) {
      await leadRepo.update(tenantId, lead.id, { sourceId });
    }

    if (!lead) {
      return { leadId: null, created: false };
    }

    await conversationRepo.update(tenantId, conversationId, { leadId: lead.id });

    const nextStatus = intentToLeadStatus(intent);
    if (nextStatus && shouldAdvanceStatus(lead.status, nextStatus)) {
      await leadRepo.update(tenantId, lead.id, { status: nextStatus });
    }

    await leadRepo.recordEvent(tenantId, {
      id: randomUUID(),
      leadId: lead.id,
      eventType: created ? "lead.created" : "message.received",
      sourceChannel: message.channel,
      externalEventId: message.externalEventId ?? message.externalMessageId,
      conversationId,
      payload: {
        text: message.text,
        intent,
        sourceCode,
      },
    });

    return { leadId: lead.id, created };
  }

  async qualify(
    tenantId: string,
    leadId: string,
    status: "contacted" | "qualified" | "converted" | "lost",
    notes?: string
  ) {
    const lead = await leadRepo.findById(tenantId, leadId);
    if (!lead) return null;

    const updated = await leadRepo.update(tenantId, leadId, { status, notes });
    if (updated) {
      await leadRepo.recordEvent(tenantId, {
        id: randomUUID(),
        leadId,
        eventType: "lead.qualified",
        payload: { status, notes },
      });
    }
    return updated;
  }

  private async ensureLeadSource(tenantId: string, code: string): Promise<string | undefined> {
    const meta = LEAD_SOURCE_CODES[code] ?? { name: code, code };
    let source = await leadRepo.findSourceByCode(tenantId, meta.code);
    if (!source) {
      const id = randomUUID();
      source = await leadRepo.createSource(tenantId, { id, name: meta.name, code: meta.code });
    }
    return source?.id;
  }
}

function shouldAdvanceStatus(current: string, next: string): boolean {
  const order = ["new", "contacted", "qualified", "converted", "lost"];
  const currentIdx = order.indexOf(current);
  const nextIdx = order.indexOf(next);
  if (currentIdx < 0 || nextIdx < 0) return false;
  return nextIdx > currentIdx && current !== "converted" && current !== "lost";
}

export const leadEngine = new LeadEngine();

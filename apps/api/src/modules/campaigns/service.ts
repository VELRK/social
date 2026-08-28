import { randomUUID } from "node:crypto";
import { sendWhatsAppTemplateMessage } from "@ai-business-saas/channel-core";
import { CampaignRepository } from "./repository.js";
import { BASIC_WHATSAPP_TEMPLATES } from "./types.js";
import { AppError } from "../../shared/utils.js";

const repo = new CampaignRepository();

function buildBodyParams(
  variableKeys: string[],
  values: Record<string, string>
): string[] {
  return variableKeys.map((key, i) => values[key] ?? values[`${i + 1}`] ?? "—");
}

function demoValuesForTemplate(variableKeys: string[], name: string): Record<string, string> {
  const defaults: Record<string, string> = {
    first_name: name.split(" ")[0] || "Customer",
    order_number: "ORD-20250828-0001",
    amount: "₹1,299",
    payment_link: "https://pay.demo.store/link",
    tracking_id: "TRK100042",
    discount: "20%",
    product_name: "Classic Cotton Shirt",
    valid_until: "31 Aug 2026",
    cart_total: "₹2,499",
    checkout_link: "https://shop.demo.store/cart",
    product_interest: "Running Sneakers",
    otp_code: "482910",
  };
  const out: Record<string, string> = {};
  variableKeys.forEach((k, i) => {
    out[k] = defaults[k] ?? `Sample ${i + 1}`;
  });
  return out;
}

export class CampaignService {
  async ensureBasicTemplates(tenantId: string) {
    const count = await repo.countTemplates(tenantId);
    if (count > 0) return repo.listTemplates(tenantId);

    for (const tpl of BASIC_WHATSAPP_TEMPLATES) {
      await repo.createTemplate(tenantId, {
        id: randomUUID(),
        name: tpl.name,
        metaTemplateName: tpl.metaTemplateName,
        language: "en",
        category: tpl.category,
        status: "approved",
        headerText: tpl.headerText ?? null,
        bodyText: tpl.bodyText,
        footerText: tpl.footerText ?? null,
        variables: tpl.variables,
        isSystem: true,
      });
    }
    return repo.listTemplates(tenantId);
  }

  async listTemplates(tenantId: string) {
    await this.ensureBasicTemplates(tenantId);
    return repo.listTemplates(tenantId);
  }

  async createTemplate(
    tenantId: string,
    input: {
      name: string;
      metaTemplateName: string;
      language?: string;
      category?: "MARKETING" | "UTILITY" | "AUTHENTICATION";
      headerText?: string | null;
      bodyText: string;
      footerText?: string | null;
      variables?: string[];
    }
  ) {
    const id = randomUUID();
    const template = await repo.createTemplate({
      id,
      ...input,
      status: "pending",
      isSystem: false,
    });
    if (!template) throw new AppError("CREATE_FAILED", "Failed to create template", 500);
    return template;
  }

  async listCampaigns(tenantId: string, page: number, limit: number) {
    return repo.listCampaigns(tenantId, page, limit);
  }

  async getCampaign(tenantId: string, id: string) {
    const campaign = await repo.findCampaign(tenantId, id);
    if (!campaign) throw new AppError("NOT_FOUND", "Campaign not found", 404);
    const recipients = await repo.listRecipients(tenantId, id);
    return { ...campaign, recipients };
  }

  async createCampaign(
    tenantId: string,
    input: {
      name: string;
      templateId: string;
      audienceType: "all_customers" | "leads" | "manual";
      channelAccountId?: string | null;
      scheduledAt?: string | null;
      manualRecipients?: Array<{ phone: string; name?: string; variables?: Record<string, string> }>;
    }
  ) {
    const template = await repo.findTemplate(tenantId, input.templateId);
    if (!template) throw new AppError("NOT_FOUND", "Template not found", 404);

    let channelAccountId = input.channelAccountId ?? null;
    if (!channelAccountId) {
      const wa = await repo.findWhatsAppChannel(tenantId);
      channelAccountId = wa?.id ?? null;
    }

    const campaignId = randomUUID();
    const campaign = await repo.createCampaign(tenantId, {
      id: campaignId,
      channelAccountId,
      templateId: input.templateId,
      name: input.name,
      audienceType: input.audienceType,
      scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
    });
    if (!campaign) throw new AppError("CREATE_FAILED", "Failed to create campaign", 500);

    let audience: Array<{ customerId: string | null; phone: string; name: string; vars: Record<string, string> }> = [];
    if (input.audienceType === "manual" && input.manualRecipients?.length) {
      audience = input.manualRecipients.map((r) => ({
        customerId: null,
        phone: r.phone,
        name: r.name ?? "Customer",
        vars: r.variables ?? demoValuesForTemplate(template.variables, r.name ?? "Customer"),
      }));
    } else {
      audience = await repo.getAudiencePhones(tenantId, input.audienceType);
      audience = audience.map((a) => ({
        ...a,
        vars: { ...demoValuesForTemplate(template.variables, a.name), ...a.vars },
      }));
    }

    for (const person of audience) {
      await repo.addRecipient(tenantId, {
        id: randomUUID(),
        campaignId,
        customerId: person.customerId,
        phone: person.phone,
        recipientName: person.name,
        variables: person.vars,
      });
    }

    await repo.updateCampaignStats(tenantId, campaignId, {
      totalRecipients: audience.length,
    });

    return repo.findCampaign(tenantId, campaignId);
  }

  async sendCampaign(tenantId: string, campaignId: string) {
    const campaign = await repo.findCampaign(tenantId, campaignId);
    if (!campaign) throw new AppError("NOT_FOUND", "Campaign not found", 404);
    if (!campaign.template) throw new AppError("BAD_REQUEST", "Template missing", 400);
    if (campaign.status === "running") {
      throw new AppError("BAD_REQUEST", "Campaign already running", 400);
    }

    const waChannel = await repo.findWhatsAppChannel(tenantId);

    const waConfig = waChannel?.config?.whatsapp;
    const hasRealCreds = Boolean(waConfig?.phoneNumberId && waConfig?.accessToken);

    await repo.updateCampaignStats(tenantId, campaignId, {
      status: "running",
      startedAt: new Date(),
    });

    const recipients = await repo.listPendingRecipients(tenantId, campaignId);
    let sent = 0;
    let failed = 0;

    for (const recipient of recipients) {
      const vars = recipient.variables ?? demoValuesForTemplate(
        campaign.template.variables,
        recipient.recipientName ?? "Customer"
      );
      const bodyParams = buildBodyParams(campaign.template.variables, vars);

      try {
        let messageId: string;
        if (hasRealCreds && waConfig) {
          const result = await sendWhatsAppTemplateMessage({
            phoneNumberId: waConfig.phoneNumberId!,
            accessToken: waConfig.accessToken!,
            to: recipient.phone,
            templateName: campaign.template.metaTemplateName,
            language: campaign.template.language,
            bodyParams,
          });
          messageId = result.messageId;
        } else {
          messageId = `demo-wa-${randomUUID().slice(0, 8)}`;
        }

        await repo.updateRecipient(tenantId, recipient.id, {
          status: hasRealCreds ? "sent" : "delivered",
          externalMessageId: messageId,
          sentAt: new Date(),
          ...(hasRealCreds ? {} : { deliveredAt: new Date() }),
        });
        sent += 1;
      } catch (err) {
        failed += 1;
        await repo.updateRecipient(tenantId, recipient.id, {
          status: "failed",
          errorMessage: err instanceof Error ? err.message : "Send failed",
        });
      }
    }

    await repo.updateCampaignStats(tenantId, campaignId, {
      status: failed === recipients.length && recipients.length > 0 ? "failed" : "completed",
      sentCount: sent,
      failedCount: failed,
      deliveredCount: hasRealCreds ? 0 : sent,
      completedAt: new Date(),
    });

    return this.getCampaign(tenantId, campaignId);
  }
}

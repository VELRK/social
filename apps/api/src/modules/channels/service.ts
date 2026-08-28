import { randomUUID, randomBytes } from "node:crypto";
import { createHmac } from "node:crypto";
import {
  getChannelAdapter,
  verifyWhatsAppHubChallenge,
  verifyMetaHubChallenge,
} from "@ai-business-saas/channel-core";
import type {
  CreateChannelAccountInput,
  UpdateChannelAccountInput,
  WidgetMessageInput,
} from "@ai-business-saas/validation";
import type { ChannelAccount, ChannelType } from "@ai-business-saas/shared-types";
import { ChannelRepository } from "./repository.js";
import { conversationEngine } from "./engine.js";
import { AppError } from "../../shared/utils.js";
import { getMetaEnvStatus, loadMetaEnvCredentials } from "../../shared/meta-env.js";
const repo = new ChannelRepository();

function generateWidgetKey(): string {
  return randomBytes(16).toString("hex");
}

function generateWebhookSecret(): string {
  return randomBytes(24).toString("hex");
}

export class ChannelService {
  async list(tenantId: string) {
    return repo.list(tenantId);
  }

  async get(tenantId: string, accountId: string) {
    const account = await repo.findById(tenantId, accountId);
    if (!account) throw new AppError("NOT_FOUND", "Channel account not found", 404);
    return account;
  }

  async create(tenantId: string, input: CreateChannelAccountInput): Promise<ChannelAccount> {
    const id = randomUUID();
    const widgetKey = input.channel === "website" ? generateWidgetKey() : undefined;
    const webhookSecret = input.channel !== "website" ? generateWebhookSecret() : undefined;

    const account = await repo.create({
      id,
      tenantId,
      channel: input.channel,
      name: input.name,
      externalAccountId: input.externalAccountId ?? input.config?.whatsapp?.wabaId ?? input.config?.meta?.pageId,
      widgetKey,
      webhookSecret,
      config: {
        autoReply: input.config?.autoReply ?? true,
        welcomeMessage: input.config?.welcomeMessage ?? "Hi! How can we help you today?",
        businessName: input.config?.businessName,
        whatsapp: input.config?.whatsapp,
        meta: input.config?.meta,
        leadAds: input.config?.leadAds,
      },
      status: "active",
    });
    if (!account) throw new AppError("CREATE_FAILED", "Failed to create channel account", 500);
    return account;
  }

  async update(tenantId: string, accountId: string, input: UpdateChannelAccountInput) {
    const existing = await repo.findById(tenantId, accountId);
    if (!existing) throw new AppError("NOT_FOUND", "Channel account not found", 404);
    const updated = await repo.update(tenantId, accountId, input);
    if (!updated) throw new AppError("NOT_FOUND", "Channel account not found", 404);
    return updated;
  }

  async handleWebhook(
    channel: ChannelType,
    accountId: string,
    rawBody: string,
    signature: string,
    payload: unknown
  ) {
    const accountRow = await repo.findByIdGlobal(accountId);
    if (!accountRow) throw new AppError("NOT_FOUND", "Channel account not found", 404);
    if (accountRow.channel !== channel) {
      throw new AppError("BAD_REQUEST", "Channel mismatch", 400);
    }
    if (accountRow.status !== "active") {
      throw new AppError("BAD_REQUEST", "Channel account is not active", 400);
    }

    const adapter = getChannelAdapter(channel);

    const verifySecret =
      channel === "whatsapp" && accountRow.config?.whatsapp?.appSecret
        ? accountRow.config.whatsapp.appSecret
        : channel === "instagram" || channel === "facebook"
          ? accountRow.config?.meta?.appSecret ??
            loadMetaEnvCredentials().appSecret ??
            accountRow.webhookSecret
          : accountRow.webhookSecret;

    if (adapter.verifyWebhook && verifySecret) {
      if (!adapter.verifyWebhook(signature, rawBody, verifySecret)) {
        throw new AppError("UNAUTHORIZED", "Invalid webhook signature", 401);
      }
    }

    const messages = adapter.parseInbound(payload, {
      tenantId: accountRow.tenantId,
      channelAccountId: accountRow.id,
      webhookSecret: accountRow.webhookSecret,
      config: accountRow.config,
    });

    const results = [];
    for (const msg of messages) {
      const result = await conversationEngine.processInbound(msg, accountRow.id);
      results.push(result);
    }

    return { processed: results.length, results };
  }

  async verifyWebhookSubscription(
    channel: ChannelType,
    accountId: string,
    mode: string | undefined,
    token: string | undefined,
    challenge: string | undefined
  ): Promise<string | null> {
    const accountRow = await repo.findByIdGlobal(accountId);
    if (!accountRow || accountRow.channel !== channel) return null;

    if (channel === "whatsapp") {
      return verifyWhatsAppHubChallenge(
        accountRow.config?.whatsapp?.verifyToken ?? loadMetaEnvCredentials().whatsappVerifyToken,
        mode,
        token,
        challenge
      );
    }

    if (channel === "instagram" || channel === "facebook") {
      return verifyMetaHubChallenge(
        accountRow.config?.meta?.verifyToken ?? loadMetaEnvCredentials().verifyToken,
        mode,
        token,
        challenge
      );
    }

    return null;
  }

  async getWidgetConfig(widgetKey: string) {
    const account = await repo.findByWidgetKey(widgetKey);
    if (!account || account.channel !== "website") {
      throw new AppError("NOT_FOUND", "Widget not found", 404);
    }
    return {
      widgetKey: account.widgetKey,
      businessName: account.config?.businessName ?? account.name,
      welcomeMessage: account.config?.welcomeMessage ?? "Hi! How can we help you today?",
      autoReply: account.config?.autoReply ?? true,
    };
  }

  async handleWidgetMessage(widgetKey: string, input: WidgetMessageInput) {
    const account = await repo.findByWidgetKey(widgetKey);
    if (!account || account.channel !== "website") {
      throw new AppError("NOT_FOUND", "Widget not found", 404);
    }

    const conversationId = input.conversationId ?? `web-${input.visitorId}`;
    const messageId = `webmsg-${randomUUID()}`;

    const adapter = getChannelAdapter("website");
    const parsed = adapter.parseInbound(
      {
        conversationId,
        messageId,
        visitorId: input.visitorId,
        displayName: input.displayName,
        text: input.text,
      },
      { tenantId: account.tenantId, channelAccountId: account.id }
    );
    const unified = parsed[0];
    if (!unified) throw new AppError("BAD_REQUEST", "Invalid message payload", 400);

    const result = await conversationEngine.processInbound(unified, account.id, {
      skipIdempotency: true,
    });

    return {
      conversationId,
      messageId: result.messageId,
      aiReply: result.aiReply,
      welcomeMessage: account.config?.welcomeMessage,
    };
  }

  getMetaEnvStatus() {
    return getMetaEnvStatus();
  }

  async connectFromEnv(tenantId: string) {
    const creds = loadMetaEnvCredentials();
    const connected: ChannelAccount[] = [];
    const skipped: string[] = [];

    const upsert = async (input: CreateChannelAccountInput) => {
      const accounts = await repo.list(tenantId);
      let existing: ChannelAccount | undefined;

      if (input.channel === "facebook" && input.config?.leadAds?.formId) {
        existing = accounts.find((a) => a.channel === "facebook" && a.config?.leadAds?.formId);
      } else if (input.channel === "facebook") {
        existing = accounts.find((a) => a.channel === "facebook" && !a.config?.leadAds?.formId);
      } else {
        existing = accounts.find((a) => a.channel === input.channel);
      }

      if (existing) {
        const updated = await repo.update(tenantId, existing.id, {
          name: input.name,
          externalAccountId: input.externalAccountId,
          config: input.config,
          status: "active",
        });
        if (updated) connected.push(updated);
        return;
      }

      const created = await this.create(tenantId, input);
      connected.push(created);
    };

    if (creds.whatsappPhoneNumberId && creds.whatsappAccessToken) {
      await upsert({
        channel: "whatsapp",
        name: "WhatsApp Business (env)",
        externalAccountId: creds.whatsappWabaId,
        config: {
          autoReply: true,
          welcomeMessage: "Hi! Thanks for messaging us on WhatsApp.",
          businessName: "Demo Store",
          whatsapp: {
            phoneNumberId: creds.whatsappPhoneNumberId,
            accessToken: creds.whatsappAccessToken,
            verifyToken: creds.whatsappVerifyToken,
            appSecret: creds.whatsappAppSecret,
            wabaId: creds.whatsappWabaId,
          },
        },
      });
    } else {
      skipped.push("whatsapp");
    }

    if (creds.pageId && creds.pageAccessToken && creds.instagramBusinessAccountId) {
      await upsert({
        channel: "instagram",
        name: "Instagram Business (env)",
        externalAccountId: creds.instagramBusinessAccountId,
        config: {
          autoReply: true,
          welcomeMessage: "Hi! Thanks for reaching out on Instagram.",
          businessName: "Demo Store",
          meta: {
            pageId: creds.pageId,
            accessToken: creds.pageAccessToken,
            appId: creds.appId,
            appSecret: creds.appSecret,
            verifyToken: creds.verifyToken,
            instagramBusinessAccountId: creds.instagramBusinessAccountId,
          },
        },
      });
    } else {
      skipped.push("instagram");
    }

    if (creds.pageId && creds.pageAccessToken) {
      await upsert({
        channel: "facebook",
        name: "Facebook Messenger (env)",
        externalAccountId: creds.pageId,
        config: {
          autoReply: true,
          welcomeMessage: "Hi! Thanks for messaging our Facebook Page.",
          businessName: "Demo Store",
          meta: {
            pageId: creds.pageId,
            accessToken: creds.pageAccessToken,
            appId: creds.appId,
            appSecret: creds.appSecret,
            verifyToken: creds.verifyToken,
          },
        },
      });
    } else {
      skipped.push("facebook");
    }

    if (creds.pageId && creds.pageAccessToken && creds.leadAdsFormId) {
      await upsert({
        channel: "facebook",
        name: "Meta Lead Ads (env)",
        externalAccountId: creds.pageId,
        config: {
          autoReply: true,
          welcomeMessage: "New lead from Meta Lead Ads",
          businessName: "Demo Store",
          leadAds: {
            pageId: creds.pageId,
            formId: creds.leadAdsFormId,
            accessToken: creds.pageAccessToken,
          },
          meta: {
            pageId: creds.pageId,
            accessToken: creds.pageAccessToken,
            appId: creds.appId,
            appSecret: creds.appSecret,
            verifyToken: creds.verifyToken,
          },
        },
      });
    } else {
      skipped.push("meta_leads");
    }

    if (connected.length === 0) {
      throw new AppError(
        "BAD_REQUEST",
        "No Meta credentials found in environment. Set META_* and WHATSAPP_* variables in .env",
        400
      );
    }

    return { connected, skipped, envStatus: getMetaEnvStatus() };
  }

  getWebhookSignature(payload: string, secret: string): string {
    return createHmac("sha256", secret).update(payload).digest("hex");
  }
}

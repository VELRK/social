import { randomUUID } from "node:crypto";
import {
  detectIntent,
  selectTools,
  formatToolsForPrompt,
  getAIProvider,
} from "@ai-business-saas/ai-core";
import {
  resolveToolArgs,
  formatToolResultsForPrompt,
  type ToolInvokeResult,
} from "@ai-business-saas/mcp-core";
import type {
  CreateAISessionInput,
  SendAIMessageInput,
  UpdateAISettingsInput,
} from "@ai-business-saas/validation";
import type { AIChatResult, AISessionDetail } from "@ai-business-saas/shared-types";
import { AIRepository } from "./repository.js";
import { TenantRepository } from "../auth/repository.js";
import { businessToolExecutor } from "../../mcp/executor.js";
import { AppError } from "../../shared/utils.js";

const repo = new AIRepository();
const tenantRepo = new TenantRepository();

export class AIService {
  async getSettings(tenantId: string) {
    return repo.getSettings(tenantId);
  }

  async updateSettings(tenantId: string, input: UpdateAISettingsInput) {
    return repo.updateSettings(tenantId, input);
  }

  async listSessions(tenantId: string, opts: { status?: string; page: number; limit: number }) {
    const { items, total } = await repo.searchSessions(tenantId, opts);
    return {
      items,
      meta: { page: opts.page, limit: opts.limit, total, totalPages: Math.ceil(total / opts.limit) },
    };
  }

  async getSession(tenantId: string, sessionId: string): Promise<AISessionDetail> {
    const session = await repo.findSession(tenantId, sessionId);
    if (!session) throw new AppError("NOT_FOUND", "AI session not found", 404);
    const messages = await repo.getMessages(tenantId, sessionId);
    return { ...session, messages };
  }

  async createSession(tenantId: string, input: CreateAISessionInput) {
    const id = randomUUID();
    const session = await repo.createSession({
      id,
      tenantId,
      conversationId: input.conversationId,
      customerId: input.customerId,
      channel: input.channel,
    });
    if (!session) throw new AppError("CREATE_FAILED", "Failed to create AI session", 500);
    return session;
  }

  async sendMessage(tenantId: string, sessionId: string, input: SendAIMessageInput): Promise<AIChatResult> {
    const session = await repo.findSession(tenantId, sessionId);
    if (!session) throw new AppError("NOT_FOUND", "AI session not found", 404);
    if (session.status !== "active") {
      throw new AppError("BAD_REQUEST", "AI session is closed", 400);
    }

    const [settings, capabilities, history] = await Promise.all([
      repo.getSettings(tenantId),
      tenantRepo.getCapabilities(tenantId),
      repo.getMessages(tenantId, sessionId),
    ]);

    const userMsgId = randomUUID();
    const userMessage = await repo.addMessage({
      id: userMsgId,
      tenantId,
      sessionId,
      role: "user",
      content: input.content,
    });
    if (!userMessage) throw new AppError("CREATE_FAILED", "Failed to save message", 500);

    const intentResult = detectIntent(input.content);
    const toolSelection = selectTools(intentResult.intent, capabilities);

    await repo.recordDecision({
      id: randomUUID(),
      tenantId,
      sessionId,
      messageId: userMsgId,
      intent: intentResult.intent,
      confidence: intentResult.confidence,
      selectedTools: toolSelection.tools.map((t) => t.name),
      reasoning: toolSelection.reasoning,
    });

    if (toolSelection.tools.length > 0) {
      await repo.recordToolSelections({
        tenantId,
        sessionId,
        messageId: userMsgId,
        tools: toolSelection.tools.map((t) => t.name),
      });
    }

    const mcpContext = {
      tenantId,
      customerId: session.customerId,
      conversationId: session.conversationId,
      sessionId,
    };

    const toolResults: ToolInvokeResult[] = [];
    for (const tool of toolSelection.tools) {
      const args = resolveToolArgs(tool.name, input.content, mcpContext);
      const result = await businessToolExecutor.invoke(mcpContext, tool.name, args);

      const summary = result.success
        ? JSON.stringify(result.data).slice(0, 4000)
        : result.error ?? "Tool failed";

      if (result.success) {
        await repo.completeToolCall({
          tenantId,
          sessionId,
          messageId: userMsgId,
          toolName: tool.name,
          resultSummary: summary,
          argumentsJson: args,
        });
      } else {
        await repo.failToolCall({
          tenantId,
          sessionId,
          messageId: userMsgId,
          toolName: tool.name,
          error: summary,
          argumentsJson: args,
        });
      }

      toolResults.push(result);
    }

    const systemPrompt = [
      settings.systemPrompt ?? "",
      "",
      "Available business tools for this tenant:",
      formatToolsForPrompt(toolSelection.tools),
      "",
      `Detected customer intent: ${intentResult.intent} (confidence: ${intentResult.confidence.toFixed(2)})`,
      "",
      "Business tool execution results (use ONLY this data — never invent prices, stock, or statuses):",
      formatToolResultsForPrompt(toolResults),
      "",
      "Respond naturally to the customer based on the tool results above.",
    ].join("\n");

    const provider = getAIProvider(settings.provider);
    const messages = [
      { role: "system" as const, content: systemPrompt },
      ...history
        .filter((m) => m.role === "user" || m.role === "assistant")
        .map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
      { role: "user" as const, content: input.content },
    ];

    let chatResponse;
    try {
      chatResponse = await provider.chat({
        model: settings.model ?? undefined,
        messages,
        temperature: settings.temperature,
        maxTokens: settings.maxTokens,
      });
    } catch (err) {
      if (settings.provider !== "mock") {
        const fallback = getAIProvider("mock");
        chatResponse = await fallback.chat({
          messages,
          temperature: settings.temperature,
          maxTokens: settings.maxTokens,
        });
      } else {
        throw err;
      }
    }

    const assistantMsgId = randomUUID();
    const assistantMessage = await repo.addMessage({
      id: assistantMsgId,
      tenantId,
      sessionId,
      role: "assistant",
      content: chatResponse.content,
      metadata: {
        provider: chatResponse.provider,
        model: chatResponse.model,
        intent: intentResult.intent,
        tools: toolSelection.tools.map((t) => t.name),
        toolResults: toolResults.map((r) => ({ tool: r.tool, success: r.success })),
      },
    });
    if (!assistantMessage) throw new AppError("CREATE_FAILED", "Failed to save assistant message", 500);

    return {
      sessionId,
      userMessage,
      assistantMessage,
      intent: intentResult.intent,
      confidence: intentResult.confidence,
      selectedTools: toolSelection.tools.map((t) => t.name),
      reasoning: toolSelection.reasoning,
      toolResults,
    };
  }
}

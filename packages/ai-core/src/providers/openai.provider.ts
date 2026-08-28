import { loadConfig } from "@ai-business-saas/config";
import type { AIProvider, ChatRequest, ChatResponse } from "../types.js";

export class OpenAIProvider implements AIProvider {
  readonly name = "openai" as const;

  async isAvailable(): Promise<boolean> {
    const config = loadConfig();
    return Boolean(config.ai.openaiApiKey);
  }

  async chat(request: ChatRequest): Promise<ChatResponse> {
    const config = loadConfig();
    if (!config.ai.openaiApiKey) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    const model = request.model ?? config.ai.openaiModel;

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.ai.openaiApiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: request.messages,
        temperature: request.temperature ?? 0.7,
        max_tokens: request.maxTokens ?? 1024,
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`OpenAI error: ${err}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };

    return {
      content: data.choices?.[0]?.message?.content ?? "",
      model,
      provider: this.name,
      usage: {
        promptTokens: data.usage?.prompt_tokens ?? 0,
        completionTokens: data.usage?.completion_tokens ?? 0,
      },
    };
  }
}

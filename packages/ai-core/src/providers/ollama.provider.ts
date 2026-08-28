import { loadConfig } from "@ai-business-saas/config";
import type { AIProvider, ChatRequest, ChatResponse } from "../types.js";

export class OllamaProvider implements AIProvider {
  readonly name = "ollama" as const;

  async isAvailable(): Promise<boolean> {
    const config = loadConfig();
    try {
      const res = await fetch(`${config.ai.ollamaBaseUrl}/api/tags`, { signal: AbortSignal.timeout(3000) });
      return res.ok;
    } catch {
      return false;
    }
  }

  async chat(request: ChatRequest): Promise<ChatResponse> {
    const config = loadConfig();
    const model = request.model ?? config.ai.ollamaModel;

    const res = await fetch(`${config.ai.ollamaBaseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: request.messages,
        stream: false,
        options: {
          temperature: request.temperature ?? 0.7,
          num_predict: request.maxTokens ?? 1024,
        },
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Ollama error: ${err}`);
    }

    const data = (await res.json()) as {
      message?: { content?: string };
      eval_count?: number;
      prompt_eval_count?: number;
    };

    return {
      content: data.message?.content ?? "",
      model,
      provider: this.name,
      usage: {
        promptTokens: data.prompt_eval_count ?? 0,
        completionTokens: data.eval_count ?? 0,
      },
    };
  }
}

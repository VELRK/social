import type { AIProvider, ChatRequest, ChatResponse } from "../types.js";

export class MockAIProvider implements AIProvider {
  readonly name = "mock" as const;

  async isAvailable(): Promise<boolean> {
    return true;
  }

  async chat(request: ChatRequest): Promise<ChatResponse> {
    const lastUser = [...request.messages].reverse().find((m) => m.role === "user");
    const text = lastUser?.content.toLowerCase() ?? "";

    let content = "I'm your AI business assistant. How can I help you today?";

    if (text.includes("product") || text.includes("price") || text.includes("buy")) {
      content = "I can help you find products and check prices. Let me search our catalog for you.";
    } else if (text.includes("order") || text.includes("track")) {
      content = "I can look up your order status and tracking information. Could you share your order number?";
    } else if (text.includes("pay") || text.includes("payment")) {
      content = "I can generate a secure payment link for your order. Would you like to proceed?";
    } else if (text.includes("hello") || text.includes("hi") || text.includes("hey")) {
      content = "Hello! Welcome to our store. I can help with products, orders, payments, and more.";
    } else if (text.includes("help") || text.includes("support")) {
      content = "I'm here to help. Please describe your issue and I'll assist you or connect you with our team.";
    }

    return {
      content,
      model: request.model ?? "mock-assistant",
      provider: this.name,
      usage: { promptTokens: 50, completionTokens: 30 },
    };
  }
}

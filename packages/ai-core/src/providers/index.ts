import type { AIProvider, AIProviderName } from "../types.js";
import { MockAIProvider } from "./mock.provider.js";
import { OllamaProvider } from "./ollama.provider.js";
import { OpenAIProvider } from "./openai.provider.js";
import { GeminiProvider } from "./gemini.provider.js";

const providers: Record<AIProviderName, AIProvider> = {
  mock: new MockAIProvider(),
  ollama: new OllamaProvider(),
  openai: new OpenAIProvider(),
  gemini: new GeminiProvider(),
};

export function getAIProvider(name: string): AIProvider {
  const provider = providers[name as AIProviderName];
  if (!provider) {
    throw new Error(`AI provider '${name}' is not supported`);
  }
  return provider;
}

export { MockAIProvider, OllamaProvider, OpenAIProvider, GeminiProvider };

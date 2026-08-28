export type AIProviderName = "mock" | "openai" | "gemini" | "ollama";
export type ChatRole = "system" | "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface ChatRequest {
  model?: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
}

export interface ChatResponse {
  content: string;
  model: string;
  provider: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
  };
}

export interface AIProvider {
  readonly name: AIProviderName;
  chat(request: ChatRequest): Promise<ChatResponse>;
  isAvailable(): Promise<boolean>;
}

export type IntentType =
  | "greeting"
  | "product_search"
  | "price_enquiry"
  | "stock_enquiry"
  | "purchase_intent"
  | "order_status"
  | "payment"
  | "shipping"
  | "support"
  | "appointment"
  | "lead"
  | "human_request"
  | "unknown";

export interface IntentResult {
  intent: IntentType;
  confidence: number;
  keywords: string[];
}

export interface ToolDefinition {
  name: string;
  capability: string;
  description: string;
}

export interface ToolSelectionResult {
  intent: IntentType;
  tools: ToolDefinition[];
  reasoning: string;
}

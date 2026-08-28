export interface McpSessionContext {
  tenantId: string;
  customerId?: string | null;
  conversationId?: string | null;
  sessionId?: string | null;
  userId?: string | null;
}

export interface ToolInvokeResult {
  tool: string;
  success: boolean;
  data?: unknown;
  error?: string;
}

export interface McpToolMeta {
  name: string;
  description: string;
  capability: string;
}

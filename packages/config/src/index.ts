export interface DatabaseConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}

export interface ApiConfig {
  port: number;
  host: string;
  nodeEnv: string;
}

export interface JwtConfig {
  secret: string;
  expiresIn: string;
}

export interface PaymentConfig {
  defaultProvider: string;
  mockWebhookSecret: string;
  publicApiUrl: string;
  razorpay: {
    keyId: string | null;
    keySecret: string | null;
    webhookSecret: string | null;
  };
}

export interface AIConfig {
  defaultProvider: string;
  openaiApiKey: string | null;
  openaiModel: string;
  geminiApiKey: string | null;
  geminiModel: string;
  ollamaBaseUrl: string;
  ollamaModel: string;
}

export interface McpConfig {
  port: number;
  host: string;
  serviceKey: string;
}

export interface AppConfig {
  database: DatabaseConfig;
  api: ApiConfig;
  jwt: JwtConfig;
  payment: PaymentConfig;
  ai: AIConfig;
  mcp: McpConfig;
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optionalEnv(name: string, fallback: string): string {
  return process.env[name] ?? fallback;
}

export function loadConfig(): AppConfig {
  return {
    database: {
      host: optionalEnv("DATABASE_HOST", "localhost"),
      port: Number(optionalEnv("DATABASE_PORT", "3306")),
      user: optionalEnv("DATABASE_USER", "saas_user"),
      password: optionalEnv("DATABASE_PASSWORD", "saas_password"),
      database: optionalEnv("DATABASE_NAME", "ai_business_saas"),
    },
    api: {
      port: Number(optionalEnv("API_PORT", "4000")),
      host: optionalEnv("API_HOST", "0.0.0.0"),
      nodeEnv: optionalEnv("NODE_ENV", "development"),
    },
    jwt: {
      secret: optionalEnv("JWT_SECRET", "dev-secret-change-in-production"),
      expiresIn: optionalEnv("JWT_EXPIRES_IN", "7d"),
    },
    payment: {
      defaultProvider: optionalEnv("PAYMENT_DEFAULT_PROVIDER", "mock"),
      mockWebhookSecret: optionalEnv("MOCK_PAYMENT_WEBHOOK_SECRET", "dev-mock-webhook-secret"),
      publicApiUrl: optionalEnv("PUBLIC_API_URL", "http://localhost:4000"),
      razorpay: {
        keyId: process.env.RAZORPAY_KEY_ID ?? null,
        keySecret: process.env.RAZORPAY_KEY_SECRET ?? null,
        webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET ?? null,
      },
    },
    ai: {
      defaultProvider: optionalEnv("AI_DEFAULT_PROVIDER", "mock"),
      openaiApiKey: process.env.OPENAI_API_KEY ?? null,
      openaiModel: optionalEnv("OPENAI_MODEL", "gpt-4o-mini"),
      geminiApiKey: process.env.GEMINI_API_KEY ?? null,
      geminiModel: optionalEnv("GEMINI_MODEL", "gemini-2.0-flash"),
      ollamaBaseUrl: optionalEnv("OLLAMA_BASE_URL", "http://localhost:11434"),
      ollamaModel: optionalEnv("OLLAMA_MODEL", "llama3.2"),
    },
    mcp: {
      port: Number(optionalEnv("MCP_PORT", "4100")),
      host: optionalEnv("MCP_HOST", "0.0.0.0"),
      serviceKey: optionalEnv("MCP_SERVICE_KEY", "dev-mcp-service-key"),
    },
  };
}

export { requireEnv, optionalEnv };

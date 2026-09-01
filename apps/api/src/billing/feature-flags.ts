export const FEATURE_FLAG_CODES = [
  'whatsapp_enabled',
  'advanced_reports_enabled',
  'multi_warehouse_enabled',
  'ai_enabled',
] as const;

export type FeatureFlagCode = (typeof FEATURE_FLAG_CODES)[number];

export const FEATURE_FLAG_LABELS: Record<FeatureFlagCode, string> = {
  whatsapp_enabled: 'WhatsApp',
  advanced_reports_enabled: 'Advanced reports',
  multi_warehouse_enabled: 'Multiple warehouses',
  ai_enabled: 'AI features',
};

export type LimitKey = 'users' | 'products' | 'orders';

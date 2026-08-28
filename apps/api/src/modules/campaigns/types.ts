export interface MessageTemplate {
  id: string;
  tenantId: string;
  channel: string;
  name: string;
  metaTemplateName: string;
  language: string;
  category: "MARKETING" | "UTILITY" | "AUTHENTICATION";
  status: "draft" | "pending" | "approved" | "rejected";
  headerText: string | null;
  bodyText: string;
  footerText: string | null;
  variables: string[];
  isSystem: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Campaign {
  id: string;
  tenantId: string;
  channelAccountId: string | null;
  templateId: string;
  name: string;
  status: "draft" | "scheduled" | "running" | "completed" | "cancelled" | "failed";
  audienceType: "all_customers" | "leads" | "manual";
  scheduledAt: Date | null;
  startedAt: Date | null;
  completedAt: Date | null;
  totalRecipients: number;
  sentCount: number;
  deliveredCount: number;
  readCount: number;
  failedCount: number;
  createdAt: Date;
  updatedAt: Date;
  template?: MessageTemplate;
}

export interface CampaignRecipient {
  id: string;
  tenantId: string;
  campaignId: string;
  customerId: string | null;
  phone: string;
  recipientName: string | null;
  variables: Record<string, string> | null;
  status: "pending" | "sent" | "delivered" | "read" | "failed";
  externalMessageId: string | null;
  errorMessage: string | null;
  sentAt: Date | null;
  deliveredAt: Date | null;
  readAt: Date | null;
  createdAt: Date;
}

export const BASIC_WHATSAPP_TEMPLATES = [
  {
    name: "Welcome Message",
    metaTemplateName: "welcome_customer",
    category: "UTILITY" as const,
    headerText: "Welcome to {{1}}!",
    bodyText: "Hi {{1}}, thanks for connecting with us on WhatsApp. Reply anytime — our AI assistant is ready to help you shop, track orders, and pay securely.",
    footerText: "Demo Store",
    variables: ["first_name"],
  },
  {
    name: "Order Confirmation",
    metaTemplateName: "order_confirmation",
    category: "UTILITY" as const,
    bodyText: "Hi {{1}}, your order {{2}} is confirmed! Total: {{3}}. We will notify you when it ships. Thank you for shopping with us.",
    footerText: "Demo Store",
    variables: ["first_name", "order_number", "amount"],
  },
  {
    name: "Payment Reminder",
    metaTemplateName: "payment_reminder",
    category: "UTILITY" as const,
    bodyText: "Hi {{1}}, your order {{2}} payment of {{3}} is pending. Pay now to confirm your order: {{4}}",
    variables: ["first_name", "order_number", "amount", "payment_link"],
  },
  {
    name: "Delivery Update",
    metaTemplateName: "delivery_update",
    category: "UTILITY" as const,
    bodyText: "Good news {{1}}! Your order {{2}} is out for delivery. Tracking: {{3}}. Expected today.",
    variables: ["first_name", "order_number", "tracking_id"],
  },
  {
    name: "Promo Offer",
    metaTemplateName: "promo_offer",
    category: "MARKETING" as const,
    headerText: "Special offer 🎉",
    bodyText: "Hi {{1}}! Get {{2}} off on {{3}}. Valid till {{4}}. Reply SHOP to order via WhatsApp.",
    footerText: "Limited time",
    variables: ["first_name", "discount", "product_name", "valid_until"],
  },
  {
    name: "Abandoned Cart",
    metaTemplateName: "abandoned_cart",
    category: "MARKETING" as const,
    bodyText: "Hi {{1}}, you left items in your cart worth {{2}}. Complete checkout here: {{3}}",
    variables: ["first_name", "cart_total", "checkout_link"],
  },
  {
    name: "Lead Follow-up",
    metaTemplateName: "lead_followup",
    category: "UTILITY" as const,
    bodyText: "Hi {{1}}, thanks for your interest! Our team reviewed your inquiry about {{2}}. Can we help you place an order today?",
    variables: ["first_name", "product_interest"],
  },
  {
    name: "OTP Verification",
    metaTemplateName: "otp_verification",
    category: "AUTHENTICATION" as const,
    bodyText: "Your verification code is {{1}}. Valid for 10 minutes. Do not share this code.",
    variables: ["otp_code"],
  },
];

import type { IntentResult, IntentType } from "./types.js";

interface IntentRule {
  intent: IntentType;
  keywords: string[];
  weight: number;
}

const RULES: IntentRule[] = [
  { intent: "greeting", keywords: ["hello", "hi", "hey", "good morning", "good evening", "namaste"], weight: 1 },
  { intent: "price_enquiry", keywords: ["price", "cost", "how much", "rate", "₹", "rs"], weight: 1.4 },
  { intent: "stock_enquiry", keywords: ["available", "stock", "size", "in stock", "xl", "large", "medium", "small"], weight: 1.3 },
  { intent: "purchase_intent", keywords: ["buy", "order", "purchase", "want this", "i want", "add to cart"], weight: 1.5 },
  { intent: "product_search", keywords: ["product", "shirt", "item", "catalog", "show me"], weight: 1.1 },
  { intent: "order_status", keywords: ["order status", "where is my", "track order", "delivery status"], weight: 1.3 },
  { intent: "payment", keywords: ["pay", "payment", "invoice", "refund", "payment link", "i paid"], weight: 1.2 },
  { intent: "shipping", keywords: ["ship", "shipping", "courier", "tracking", "delivered"], weight: 1.2 },
  { intent: "appointment", keywords: ["appointment", "book", "schedule", "slot", "visit", "site visit"], weight: 1.2 },
  { intent: "lead", keywords: ["interested", "quote", "enquiry", "inquiry", "contact"], weight: 1 },
  { intent: "human_request", keywords: ["human", "agent", "representative", "talk to someone", "real person", "call me"], weight: 1.4 },
  { intent: "support", keywords: ["help", "support", "problem", "issue", "complaint", "return"], weight: 1.1 },
];

export function detectIntent(message: string): IntentResult {
  const text = message.toLowerCase();
  const scores = new Map<IntentType, { score: number; keywords: string[] }>();

  for (const rule of RULES) {
    const matched = rule.keywords.filter((kw) => text.includes(kw));
    if (matched.length > 0) {
      const current = scores.get(rule.intent) ?? { score: 0, keywords: [] };
      current.score += matched.length * rule.weight;
      current.keywords.push(...matched);
      scores.set(rule.intent, current);
    }
  }

  if (scores.size === 0) {
    return { intent: "unknown", confidence: 0.3, keywords: [] };
  }

  let bestIntent: IntentType = "unknown";
  let bestScore = 0;
  let bestKeywords: string[] = [];

  for (const [intent, data] of scores) {
    if (data.score > bestScore) {
      bestScore = data.score;
      bestIntent = intent;
      bestKeywords = data.keywords;
    }
  }

  const confidence = Math.min(0.95, 0.5 + bestScore * 0.1);
  return { intent: bestIntent, confidence, keywords: [...new Set(bestKeywords)] };
}

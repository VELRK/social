export type PlatformId =
  | "whatsapp"
  | "instagram"
  | "facebook"
  | "youtube"
  | "meta_leads"
  | "website";

export interface PlatformDef {
  id: PlatformId;
  channel: "whatsapp" | "instagram" | "facebook" | "youtube" | "website";
  name: string;
  brand: string;
  icon: string;
  description: string;
  features: string[];
  docsUrl?: string;
  isLeadAds?: boolean;
}

export const CONNECT_PLATFORMS: PlatformDef[] = [
  {
    id: "whatsapp",
    channel: "whatsapp",
    name: "WhatsApp Business",
    brand: "#25D366",
    icon: "WA",
    description: "Direct Cloud API — DMs, lead capture, payment links, order updates",
    features: ["Direct App", "Leads", "Payments", "Campaigns"],
    docsUrl: "https://developers.facebook.com/docs/whatsapp/cloud-api",
  },
  {
    id: "instagram",
    channel: "instagram",
    name: "Instagram",
    brand: "#E4405F",
    icon: "IG",
    description: "Connect Instagram Business — DMs, comments, story replies → CRM leads",
    features: ["DM", "Comments", "Leads", "AI Sales"],
    docsUrl: "https://developers.facebook.com/docs/instagram-api",
  },
  {
    id: "facebook",
    channel: "facebook",
    name: "Facebook Messenger",
    brand: "#1877F2",
    icon: "FB",
    description: "Page inbox & comments synced to omnichannel CRM conversations",
    features: ["Messenger", "Comments", "Leads", "Meta"],
    docsUrl: "https://developers.facebook.com/docs/messenger-platform",
  },
  {
    id: "youtube",
    channel: "youtube",
    name: "YouTube",
    brand: "#FF0000",
    icon: "YT",
    description: "Capture comment inquiries and route to AI sales assistant",
    features: ["Comments", "Leads", "Auto Reply"],
    docsUrl: "https://developers.google.com/youtube/v3",
  },
  {
    id: "meta_leads",
    channel: "facebook",
    name: "Meta Lead Ads",
    brand: "#0081FB",
    icon: "ML",
    description: "Facebook & Instagram lead forms → auto-create CRM leads & follow-up",
    features: ["Lead Forms", "Instant CRM", "Workflows"],
    isLeadAds: true,
    docsUrl: "https://developers.facebook.com/docs/marketing-api/guides/lead-ads",
  },
  {
    id: "website",
    channel: "website",
    name: "Website Chat",
    brand: "#039855",
    icon: "WEB",
    description: "Embeddable AI widget for your store — chat, cart, checkout",
    features: ["Widget", "Leads", "Commerce"],
  },
];

export const LEAD_SOURCE_CODES: Record<PlatformId, string> = {
  whatsapp: "WHATSAPP",
  instagram: "INSTAGRAM_DM",
  facebook: "FACEBOOK_MESSAGE",
  youtube: "YOUTUBE_COMMENT",
  meta_leads: "META_LEAD_ADS",
  website: "WEBSITE",
};

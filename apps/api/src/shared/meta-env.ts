export interface MetaEnvCredentials {
  appId?: string;
  appSecret?: string;
  verifyToken?: string;
  pageId?: string;
  pageAccessToken?: string;
  instagramBusinessAccountId?: string;
  leadAdsFormId?: string;
  whatsappPhoneNumberId?: string;
  whatsappAccessToken?: string;
  whatsappVerifyToken?: string;
  whatsappWabaId?: string;
  whatsappAppSecret?: string;
}

function env(key: string): string | undefined {
  const val = process.env[key]?.trim();
  return val || undefined;
}

export function loadMetaEnvCredentials(): MetaEnvCredentials {
  return {
    appId: env("META_APP_ID"),
    appSecret: env("META_APP_SECRET") ?? env("WHATSAPP_APP_SECRET"),
    verifyToken: env("META_VERIFY_TOKEN") ?? env("WHATSAPP_VERIFY_TOKEN"),
    pageId: env("META_PAGE_ID"),
    pageAccessToken: env("META_PAGE_ACCESS_TOKEN"),
    instagramBusinessAccountId: env("META_INSTAGRAM_BUSINESS_ACCOUNT_ID"),
    leadAdsFormId: env("META_LEAD_ADS_FORM_ID"),
    whatsappPhoneNumberId: env("WHATSAPP_PHONE_NUMBER_ID"),
    whatsappAccessToken: env("WHATSAPP_ACCESS_TOKEN"),
    whatsappVerifyToken: env("WHATSAPP_VERIFY_TOKEN") ?? env("META_VERIFY_TOKEN"),
    whatsappWabaId: env("WHATSAPP_WABA_ID"),
    whatsappAppSecret: env("WHATSAPP_APP_SECRET") ?? env("META_APP_SECRET"),
  };
}

function mask(value: string | undefined, visible = 4): string | null {
  if (!value) return null;
  if (value.length <= visible * 2) return "••••";
  return `${value.slice(0, visible)}…${value.slice(-visible)}`;
}

export interface MetaEnvPlatformStatus {
  id: "whatsapp" | "instagram" | "facebook" | "meta_leads";
  configured: boolean;
  missing: string[];
  preview: Record<string, string | null>;
}

export function getMetaEnvStatus(): {
  hasAny: boolean;
  shared: { appId: boolean; appSecret: boolean; verifyToken: boolean };
  platforms: MetaEnvPlatformStatus[];
} {
  const creds = loadMetaEnvCredentials();

  const whatsappMissing: string[] = [];
  if (!creds.whatsappPhoneNumberId) whatsappMissing.push("WHATSAPP_PHONE_NUMBER_ID");
  if (!creds.whatsappAccessToken) whatsappMissing.push("WHATSAPP_ACCESS_TOKEN");

  const instagramMissing: string[] = [];
  if (!creds.pageId) instagramMissing.push("META_PAGE_ID");
  if (!creds.pageAccessToken) instagramMissing.push("META_PAGE_ACCESS_TOKEN");
  if (!creds.instagramBusinessAccountId) instagramMissing.push("META_INSTAGRAM_BUSINESS_ACCOUNT_ID");

  const facebookMissing: string[] = [];
  if (!creds.pageId) facebookMissing.push("META_PAGE_ID");
  if (!creds.pageAccessToken) facebookMissing.push("META_PAGE_ACCESS_TOKEN");

  const leadAdsMissing: string[] = [];
  if (!creds.pageId) leadAdsMissing.push("META_PAGE_ID");
  if (!creds.pageAccessToken) leadAdsMissing.push("META_PAGE_ACCESS_TOKEN");
  if (!creds.leadAdsFormId) leadAdsMissing.push("META_LEAD_ADS_FORM_ID");

  const platforms: MetaEnvPlatformStatus[] = [
    {
      id: "whatsapp",
      configured: whatsappMissing.length === 0,
      missing: whatsappMissing,
      preview: {
        phoneNumberId: mask(creds.whatsappPhoneNumberId),
        accessToken: mask(creds.whatsappAccessToken),
        wabaId: mask(creds.whatsappWabaId),
      },
    },
    {
      id: "instagram",
      configured: instagramMissing.length === 0,
      missing: instagramMissing,
      preview: {
        pageId: mask(creds.pageId),
        instagramBusinessAccountId: mask(creds.instagramBusinessAccountId),
        accessToken: mask(creds.pageAccessToken),
      },
    },
    {
      id: "facebook",
      configured: facebookMissing.length === 0,
      missing: facebookMissing,
      preview: {
        pageId: mask(creds.pageId),
        accessToken: mask(creds.pageAccessToken),
      },
    },
    {
      id: "meta_leads",
      configured: leadAdsMissing.length === 0,
      missing: leadAdsMissing,
      preview: {
        pageId: mask(creds.pageId),
        formId: mask(creds.leadAdsFormId),
        accessToken: mask(creds.pageAccessToken),
      },
    },
  ];

  return {
    hasAny: platforms.some((p) => p.configured),
    shared: {
      appId: Boolean(creds.appId),
      appSecret: Boolean(creds.appSecret),
      verifyToken: Boolean(creds.verifyToken),
    },
    platforms,
  };
}

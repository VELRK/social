import { apiClient, unwrap } from './client';
import type { Paginated } from './types';

export type WhatsAppAccount = {
  id: string;
  phoneNumberId?: string | null;
  wabaId?: string | null;
  businessDisplayName?: string | null;
  accessTokenMasked?: string | null;
  hasAccessToken: boolean;
  verifyToken: string;
  appSecretMasked?: string | null;
  hasAppSecret: boolean;
  isConnected: boolean;
  lastWebhookAt?: string | null;
  webhookUrl: string;
  oauthRedirectUrl: string;
};

export type WhatsAppTemplate = {
  id: string;
  name: string;
  language: string;
  category: string;
  headerType: 'NONE' | 'TEXT' | 'IMAGE' | 'VIDEO';
  headerText?: string | null;
  headerMediaUrl?: string | null;
  body: string;
  footer?: string | null;
  buttons?: unknown;
  status: string;
  createdAt: string;
};

export type WhatsAppCampaign = {
  id: string;
  name: string;
  templateId: string;
  template?: { id: string; name: string; language: string; headerType: string; body?: string; headerMediaUrl?: string | null } | null;
  audience: string;
  customPhones?: string[] | null;
  status: string;
  productId?: string | null;
  paymentLinkId?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  totalRecipients: number;
  sentCount: number;
  deliveredCount: number;
  failedCount: number;
  repliedCount: number;
  conversionCount: number;
  lastError?: string | null;
  createdAt: string;
  messages?: Array<{
    id: string;
    phone: string;
    status: string;
    simulated: boolean;
    errorMessage?: string | null;
    sentAt?: string | null;
  }>;
  conversions?: Array<{
    id: string;
    type: string;
    source: string;
    phone?: string | null;
    occurredAt: string;
  }>;
};

export type WhatsAppConversion = {
  id: string;
  campaignId?: string | null;
  type: string;
  source: string;
  phone?: string | null;
  eventKey: string;
  occurredAt: string;
};

export const whatsappClient = {
  account() {
    return unwrap<WhatsAppAccount>(apiClient.get('/whatsapp/account'));
  },
  saveAccount(body: object) {
    return unwrap<WhatsAppAccount>(apiClient.put('/whatsapp/account', body));
  },
  templates(params: Record<string, string | number | undefined> = {}) {
    return unwrap<Paginated<WhatsAppTemplate>>(apiClient.get('/whatsapp/templates', { params }));
  },
  createTemplate(body: object) {
    return unwrap<WhatsAppTemplate>(apiClient.post('/whatsapp/templates', body));
  },
  updateTemplate(id: string, body: object) {
    return unwrap<WhatsAppTemplate>(apiClient.patch(`/whatsapp/templates/${id}`, body));
  },
  removeTemplate(id: string) {
    return unwrap(apiClient.delete(`/whatsapp/templates/${id}`));
  },
  uploadTemplateMedia(id: string, file: File) {
    const data = new FormData();
    data.append('file', file);
    return unwrap<WhatsAppTemplate>(apiClient.post(`/whatsapp/templates/${id}/media`, data));
  },
  campaigns(params: Record<string, string | number | undefined> = {}) {
    return unwrap<Paginated<WhatsAppCampaign>>(apiClient.get('/whatsapp/campaigns', { params }));
  },
  createCampaign(body: object) {
    return unwrap<WhatsAppCampaign>(apiClient.post('/whatsapp/campaigns', body));
  },
  getCampaign(id: string) {
    return unwrap<WhatsAppCampaign>(apiClient.get(`/whatsapp/campaigns/${id}`));
  },
  updateCampaign(id: string, body: object) {
    return unwrap<WhatsAppCampaign>(apiClient.patch(`/whatsapp/campaigns/${id}`, body));
  },
  removeCampaign(id: string) {
    return unwrap(apiClient.delete(`/whatsapp/campaigns/${id}`));
  },
  runCampaign(id: string) {
    return unwrap<WhatsAppCampaign>(apiClient.post(`/whatsapp/campaigns/${id}/run`));
  },
  conversions(params: Record<string, string | number | undefined> = {}) {
    return unwrap<Paginated<WhatsAppConversion>>(apiClient.get('/whatsapp/conversions', { params }));
  },
};

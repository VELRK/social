import { apiClient, unwrap } from './client';
import type { Paginated, Session } from './types';

export const FEATURE_FLAG_CODES = [
  'whatsapp_enabled',
  'advanced_reports_enabled',
  'multi_warehouse_enabled',
  'ai_enabled',
] as const;

export const FEATURE_FLAG_LABELS: Record<(typeof FEATURE_FLAG_CODES)[number], string> = {
  whatsapp_enabled: 'WhatsApp',
  advanced_reports_enabled: 'Advanced reports',
  multi_warehouse_enabled: 'Multiple warehouses',
  ai_enabled: 'AI features',
};

export type PlanFeature = { id?: string; code: string; enabled: boolean };

export type PlanRow = {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  price: string;
  interval: 'MONTHLY' | 'YEARLY';
  currency: string;
  trialDays: number;
  maxUsers: number | null;
  maxProducts: number | null;
  maxOrders: number | null;
  isActive: boolean;
  isPublic: boolean;
  sortOrder?: number;
  features: PlanFeature[];
};

export type SubscriptionRow = {
  id: string;
  tenantId: string;
  planId: string;
  status: string;
  startsAt: string;
  endsAt?: string | null;
  trialEndsAt?: string | null;
  cancelledAt?: string | null;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  plan?: PlanRow;
  tenant?: { id: string; name: string; slug: string; status?: string };
  invoices?: InvoiceRow[];
};

export type InvoiceRow = {
  id: string;
  invoiceNumber: string;
  amount: string;
  currency: string;
  status: string;
  dueAt: string;
  paidAt?: string | null;
  note?: string | null;
  tenant?: { id: string; name: string; slug: string };
  subscription?: { id: string; plan?: { code: string; name: string } };
};

export type FlagRow = {
  tenantId: string;
  name?: string;
  slug?: string;
  flags: { code: string; label: string; enabled: boolean }[];
};

export type Entitlements = {
  platform: boolean;
  entitled: boolean;
  plan: {
    id: string;
    code: string;
    name: string;
    status: string;
    currentPeriodEnd: string;
    trialEndsAt?: string | null;
  } | null;
  status: string;
  limits: { users: number | null; products: number | null; orders: number | null };
  usage: { users: number; products: number; orders: number };
  flags: Record<string, boolean>;
};

export type OnboardingStatus = {
  kind: 'platform' | 'business';
  steps: { key: string; label: string; done: boolean }[];
  complete: boolean;
  entitlements?: Entitlements;
  store?: { timezone: string; currency: string; legalName?: string | null; phone?: string | null };
};

export const plansClient = {
  catalog(params: Record<string, string | number | undefined> = {}) {
    return unwrap<Paginated<PlanRow>>(apiClient.get('/plans/catalog', { params }));
  },
  list(params: Record<string, string | number | undefined>) {
    return unwrap<Paginated<PlanRow>>(apiClient.get('/plans', { params }));
  },
  get(id: string) {
    return unwrap<PlanRow>(apiClient.get(`/plans/${id}`));
  },
  create(body: object) {
    return unwrap<PlanRow>(apiClient.post('/plans', body));
  },
  update(id: string, body: object) {
    return unwrap<PlanRow>(apiClient.patch(`/plans/${id}`, body));
  },
  remove(id: string) {
    return unwrap(apiClient.delete(`/plans/${id}`));
  },
};

export const subscriptionsClient = {
  list(params: Record<string, string | number | undefined>) {
    return unwrap<Paginated<SubscriptionRow>>(apiClient.get('/subscriptions', { params }));
  },
  current() {
    return unwrap<SubscriptionRow | null>(apiClient.get('/subscriptions/current'));
  },
  get(id: string) {
    return unwrap<SubscriptionRow>(apiClient.get(`/subscriptions/${id}`));
  },
  assign(body: { tenantId: string; planId: string; trial?: boolean }) {
    return unwrap<SubscriptionRow>(apiClient.post('/subscriptions', body));
  },
  changePlan(id: string, planId: string) {
    return unwrap<SubscriptionRow>(apiClient.patch(`/subscriptions/${id}/change-plan`, { planId }));
  },
  cancel(id: string) {
    return unwrap<SubscriptionRow>(apiClient.patch(`/subscriptions/${id}/cancel`, {}));
  },
};

export const invoicesClient = {
  list(params: Record<string, string | number | undefined>) {
    return unwrap<Paginated<InvoiceRow>>(apiClient.get('/invoices', { params }));
  },
  pay(id: string, note?: string) {
    return unwrap<InvoiceRow>(apiClient.post(`/invoices/${id}/pay`, { note }));
  },
};

export const featureFlagsClient = {
  list() {
    return unwrap<{
      catalog: { code: string; label: string }[];
      items: FlagRow[];
      entitlements: Entitlements;
    }>(apiClient.get('/feature-flags'));
  },
  upsert(body: { code: string; enabled: boolean; tenantId?: string }) {
    return unwrap(apiClient.put('/feature-flags', body));
  },
};

export const onboardingClient = {
  register(body: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    businessName: string;
    slug: string;
    planCode?: string;
    phone?: string;
  }) {
    return unwrap<{
      tokens: { accessToken: string; refreshToken: string };
      session: Session;
    }>(apiClient.post('/onboarding/register', body));
  },
  status() {
    return unwrap<OnboardingStatus>(apiClient.get('/onboarding/status'));
  },
  configureStore(body: { timezone?: string; currency?: string; legalName?: string; phone?: string }) {
    return unwrap(apiClient.put('/onboarding/store', body));
  },
};

export function limitLabel(value: number | null | undefined) {
  return value == null ? 'Unlimited' : String(value);
}

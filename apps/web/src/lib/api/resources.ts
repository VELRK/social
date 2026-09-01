import { apiClient, unwrap } from './client';
import type { Paginated } from './types';

export const tenantClient = {
  list(params: Record<string, string | number | undefined>) {
    return unwrap<Paginated<Record<string, unknown>>>(apiClient.get('/tenants', { params }));
  },
  create(body: object) {
    return unwrap(apiClient.post('/tenants', body));
  },
  update(id: string, body: object) {
    return unwrap(apiClient.patch(`/tenants/${id}`, body));
  },
  suspend(id: string) {
    return unwrap(apiClient.patch(`/tenants/${id}/suspend`));
  },
  activate(id: string) {
    return unwrap(apiClient.patch(`/tenants/${id}/activate`));
  },
  remove(id: string) {
    return unwrap(apiClient.delete(`/tenants/${id}`));
  },
};

export const moduleClient = {
  list() {
    return unwrap<Array<Record<string, unknown>>>(apiClient.get('/modules'));
  },
  update(id: string, body: object) {
    return unwrap(apiClient.patch(`/modules/${id}`, body));
  },
};

export const auditClient = {
  list(params: Record<string, string | number | undefined>) {
    return unwrap<Paginated<Record<string, unknown>>>(apiClient.get('/audit-logs', { params }));
  },
  get(id: string) {
    return unwrap<Record<string, unknown>>(apiClient.get(`/audit-logs/${id}`));
  },
};

export const dashboardClient = {
  summary() {
    return unwrap<{
      kind: string;
      cards: { key: string; label: string; value: number }[];
      recentAudit: Array<Record<string, unknown>>;
      recentOrders: Array<{
        id: string;
        orderNumber: string;
        total: number;
        orderStatus: string;
        paymentStatus: string;
        createdAt: string;
        customer: { name: string };
      }>;
      topProducts: Array<{ productId: string; name: string; quantity: number; revenue: number }>;
      salesSeries: Array<{ day: string; revenue: number; orders: number }>;
      orderStatus: Array<{ status: string; count: number }>;
    }>(apiClient.get('/dashboard'));
  },
};

export const settingsClient = {
  list() {
    return unwrap<Array<{ id: string; groupKey: string; key: string; value: unknown }>>(
      apiClient.get('/settings'),
    );
  },
  save(body: { groupKey: string; key: string; value: object }) {
    return unwrap(apiClient.put('/settings', body));
  },
};

import { apiClient, unwrap } from './client';

export type ReportKind =
  | 'sales'
  | 'orders'
  | 'products'
  | 'customers'
  | 'inventory'
  | 'payments'
  | 'refunds'
  | 'tax';

export type ReportPayload = {
  kind: ReportKind;
  summary: Record<string, number>;
  rows: Array<Record<string, unknown>>;
  recent?: Array<Record<string, unknown>>;
};

export const reportClient = {
  get(kind: ReportKind, params: { from?: string; to?: string }) {
    return unwrap<ReportPayload>(apiClient.get(`/reports/${kind}`, { params }));
  },
  async export(kind: ReportKind, params: { from?: string; to?: string }) {
    const res = await apiClient.get<Blob>(`/reports/${kind}/export`, {
      params,
      responseType: 'blob',
    });
    return res.data;
  },
};

import { AsyncLocalStorage } from 'node:async_hooks';

export type RequestStore = {
  requestId: string;
  userId?: string;
  tenantId?: string;
  ipAddress?: string;
  userAgent?: string;
};

export const requestContext = new AsyncLocalStorage<RequestStore>();

export function getRequestStore(): RequestStore | undefined {
  return requestContext.getStore();
}

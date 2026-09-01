import { apiClient, setAccessToken, unwrap } from './client';
import type { NavItem, Session } from './types';

export const authClient = {
  login(email: string, password: string, tenantSlug?: string) {
    return unwrap<
      | { requiresTenantSelection: true; tenants: { id: string; name: string; slug: string }[] }
      | {
          requiresTenantSelection: false;
          tokens: { accessToken: string; refreshToken: string };
          session: Session;
        }
    >(apiClient.post('/auth/login', { email, password, tenantSlug }));
  },
  logout() {
    return unwrap(apiClient.post('/auth/logout', {})).finally(() => setAccessToken(null));
  },
  me() {
    return unwrap<Session>(apiClient.get('/auth/me'));
  },
  navigation() {
    return unwrap<NavItem[]>(apiClient.get('/auth/navigation'));
  },
  switchTenant(tenantId: string) {
    return unwrap<{ tokens: { accessToken: string }; session: Session }>(
      apiClient.post('/auth/switch-tenant', { tenantId }),
    );
  },
};

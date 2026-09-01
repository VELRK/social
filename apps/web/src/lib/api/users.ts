import { apiClient, unwrap } from './client';
import type { Paginated } from './types';

export type UserRow = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  status: string;
  createdAt: string;
  userRoles: { role: { id: string; code: string; name: string } }[];
};

export const userClient = {
  list(params: Record<string, string | number | undefined>) {
    return unwrap<Paginated<UserRow>>(apiClient.get('/users', { params }));
  },
  get(id: string) {
    return unwrap<UserRow>(apiClient.get(`/users/${id}`));
  },
  create(body: object) {
    return unwrap<UserRow>(apiClient.post('/users', body));
  },
  update(id: string, body: object) {
    return unwrap<UserRow>(apiClient.patch(`/users/${id}`, body));
  },
  activate(id: string) {
    return unwrap<UserRow>(apiClient.patch(`/users/${id}/activate`));
  },
  deactivate(id: string) {
    return unwrap<UserRow>(apiClient.patch(`/users/${id}/deactivate`));
  },
  remove(id: string) {
    return unwrap(apiClient.delete(`/users/${id}`));
  },
};

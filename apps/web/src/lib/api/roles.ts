import { apiClient, unwrap } from './client';
import type { Paginated } from './types';

export type RoleRow = {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  isSystem: boolean;
  isActive: boolean;
  _count?: { rolePermissions: number; userRoles: number };
  permissionIds?: string[];
};

export type PermissionMatrixModule = {
  id: string;
  code: string;
  name: string;
  icon: string;
  actions: { id: string; code: string; name: string; permissionId: string | null; permissionCode: string }[];
};

export const roleClient = {
  list(params: Record<string, string | number | undefined>) {
    return unwrap<Paginated<RoleRow>>(apiClient.get('/roles', { params }));
  },
  get(id: string) {
    return unwrap<RoleRow>(apiClient.get(`/roles/${id}`));
  },
  create(body: object) {
    return unwrap<RoleRow>(apiClient.post('/roles', body));
  },
  update(id: string, body: object) {
    return unwrap<RoleRow>(apiClient.patch(`/roles/${id}`, body));
  },
  setPermissions(id: string, permissionIds: string[]) {
    return unwrap<RoleRow>(apiClient.put(`/roles/${id}/permissions`, { permissionIds }));
  },
  remove(id: string) {
    return unwrap(apiClient.delete(`/roles/${id}`));
  },
  matrix() {
    return unwrap<PermissionMatrixModule[]>(apiClient.get('/permissions'));
  },
};

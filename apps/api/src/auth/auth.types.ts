export type AuthUser = {
  userId: string;
  tenantId: string;
  email: string;
  isPlatformUser: boolean;
  isPlatformTenant: boolean;
  permissions: string[];
  roleCodes: string[];
};

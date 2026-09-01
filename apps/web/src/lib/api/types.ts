export type ApiSuccess<T> = { success: true; message: string; data: T };
export type ApiError = {
  success: false;
  message: string;
  error_code?: string;
  errors?: unknown[];
};
export type Paginated<T> = {
  items: T[];
  meta: { total: number; page: number; pageSize: number; pageCount: number };
};

export type SessionUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isPlatformUser: boolean;
};

export type SessionTenant = {
  id: string;
  name: string;
  slug: string;
  isPlatform: boolean;
  currency: string;
  timezone: string;
  locale: string;
};

export type Session = {
  user: SessionUser;
  tenant: SessionTenant;
  permissions: string[];
  roles: string[];
  memberships: { id: string; name: string; slug: string; isPlatform: boolean }[];
};

export type NavItem = {
  id: string;
  code: string;
  name: string;
  icon: string;
  route: string | null;
  children?: NavItem[];
};

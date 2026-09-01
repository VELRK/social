import axios, { AxiosError } from 'axios';
import type { ApiError, ApiSuccess } from './types';

const TOKEN_KEY = 'ecomm_access_token';

export function getAccessToken() {
  if (typeof window === 'undefined') return null;
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setAccessToken(token: string | null) {
  if (typeof window === 'undefined') return;
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
}

export const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1',
  withCredentials: true,
});

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshing: Promise<string | null> | null = null;

apiClient.interceptors.response.use(
  (res) => res,
  async (error: AxiosError<ApiError>) => {
    const original = error.config;
    const status = error.response?.status;
    if (status === 401 && original && !original.url?.includes('/auth/refresh')) {
      if (!refreshing) {
        refreshing = apiClient
          .post<ApiSuccess<{ tokens: { accessToken: string } }>>('/auth/refresh', {})
          .then((res) => {
            const token = res.data.data.tokens.accessToken;
            setAccessToken(token);
            return token;
          })
          .catch(() => {
            setAccessToken(null);
            if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
              window.location.href = '/login';
            }
            return null;
          })
          .finally(() => {
            refreshing = null;
          });
      }
      const token = await refreshing;
      if (token && original.headers) {
        original.headers.Authorization = `Bearer ${token}`;
        return apiClient(original);
      }
    }
    const payload = error.response?.data;
    const network = !error.response && (error.code === 'ERR_NETWORK' || error.message === 'Network Error');
    const message =
      payload?.message ??
      (status === 401
        ? 'Session expired'
        : status === 403
          ? 'You do not have permission to access this resource'
          : network
            ? 'Cannot reach the API. Check that it is running and CORS allows this origin.'
            : 'Request failed');
    return Promise.reject(Object.assign(new Error(message), { status, payload }));
  },
);

export async function unwrap<T>(promise: Promise<{ data: ApiSuccess<T> }>) {
  const res = await promise;
  return res.data;
}

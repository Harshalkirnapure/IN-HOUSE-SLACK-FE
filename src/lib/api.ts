import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';

import type { AppStore } from '../app/store';
import { clearCredentials, refreshAccessToken } from '../features/auth/authSlice';
import { errorShown } from '../features/ui/uiSlice';
import { getSocket } from './socket';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
});

declare module 'axios' {
  interface AxiosRequestConfig {
    /**
     * Set when the caller renders this failure itself (form message, inline
     * banner, board toast) so it does not also raise a global toast.
     */
    skipGlobalError?: boolean;
  }
}

/**
 * The store is injected after creation (see app/store.ts) so that api.ts does
 * not import the store at module scope — that cycle would leave the slice
 * uninitialised when the store is created.
 */
let appStore: AppStore | null = null;

export function bindApiStore(store: AppStore): void {
  appStore = store;
}

function getStore(): AppStore {
  if (!appStore) {
    throw new Error('API store has not been bound yet');
  }
  return appStore;
}

api.interceptors.request.use((config) => {
  const token = appStore?.getState().auth.accessToken;

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // Lets the server tag its fan-out so this tab can ignore its own echo.
  const socketId = getSocket().id;
  if (socketId) {
    config.headers['x-socket-id'] = socketId;
  }

  return config;
});

function failureMessage(error: AxiosError): string {
  const data = error.response?.data as { message?: string } | undefined;
  if (data?.message) return data.message;
  if (!error.response) return 'Cannot reach the server';
  return `Something went wrong on the server (${error.response.status})`;
}

type RetryableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

/** These must never trigger the refresh dance, or a failure loops. */
const AUTH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetryableConfig | undefined;
    const url = original?.url ?? '';
    const isAuthPath = AUTH_PATHS.some((path) => url.includes(path));

    // Background calls (session refresh, read receipts) report transport and 5xx
    // failures once, globally; calls with their own error UI opt out.
    if (!original?.skipGlobalError && (!error.response || error.response.status >= 500)) {
      appStore?.dispatch(errorShown(failureMessage(error)));
    }

    if (!original || error.response?.status !== 401 || original._retry || isAuthPath) {
      return Promise.reject(error);
    }

    original._retry = true;

    try {
      const token = await getStore().dispatch(refreshAccessToken()).unwrap();
      original.headers.Authorization = `Bearer ${token}`;
      return await api(original);
    } catch (refreshError) {
      getStore().dispatch(clearCredentials());

      if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
        window.location.assign('/login');
      }

      return Promise.reject(refreshError);
    }
  },
);

import type {
  AxiosError,
  AxiosInstance,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from 'axios';
import axios from 'axios';
import { Cookies } from 'react-cookie';

import { getRuntimeApiUrl } from '@/lib/runtime-config';

import { API_URL } from '@/constants/api-config';
import * as httpCode from '@/constants/enum/httpStatus';
import { refreshRequest } from '@/requests/auth/loginRequest';
import { clearAuthCookies } from '@/utils/auth';

import { IErrorResponse } from '@/types/error';

const REQUEST_TIMEOUT_MS = 20_000;
const COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;
const AUTH_COOKIE_KEYS = [
  'accessToken',
  'ssoToken',
  'refreshToken',
  'userId',
  'userRole',
  'username',
  'isLoggedIn',
] as const;

let browserCookiesInstance: Cookies | null = null;
let inFlightRefreshPromise: Promise<string | null> | null = null;

/**
 * Returns a shared browser-only `Cookies` instance so axios interceptors
 * and React `<CookiesProvider>` stay synchronously in sync.
 * Returns `undefined` during SSR so server requests never share cookie state.
 */
export function getBrowserCookies(): Cookies | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  if (!browserCookiesInstance) {
    browserCookiesInstance = new Cookies();
  }
  return browserCookiesInstance;
}

function readCookieToken(cookies?: Cookies): string {
  if (!cookies) return '';
  const raw = cookies.get('accessToken') || cookies.get('ssoToken');
  if (typeof raw === 'string') return raw.trim();
  return raw ? String(raw).trim() : '';
}

function extractRequestBearerToken(
  config?: InternalAxiosRequestConfig,
): string {
  if (!config?.headers) return '';
  const rawAuth =
    typeof config.headers.get === 'function'
      ? config.headers.get('Authorization')
      : config.headers.Authorization;
  if (typeof rawAuth !== 'string') return '';
  const trimmed = rawAuth.trim();
  if (/^bearer\s+/i.test(trimmed)) {
    return trimmed.replace(/^bearer\s+/i, '').trim();
  }
  return '';
}

function clearAuthorizationHeader(config: InternalAxiosRequestConfig): void {
  if (!config.headers) return;
  if (typeof config.headers.delete === 'function') {
    config.headers.delete('Authorization');
  } else {
    delete config.headers.Authorization;
  }
}

function setAuthorizationHeader(
  config: InternalAxiosRequestConfig,
  token: string,
): void {
  if (!config.headers || !token) return;
  if (typeof config.headers.set === 'function') {
    config.headers.set('Authorization', `Bearer ${token}`);
  } else {
    config.headers.Authorization = `Bearer ${token}`;
  }
}

function getErrorHttpStatus(err: unknown): number | null {
  if (!err || typeof err !== 'object') return null;
  const candidate = err as {
    status?: unknown;
    statusCode?: unknown;
    response?: { status?: unknown };
  };
  const raw =
    candidate.status ?? candidate.statusCode ?? candidate.response?.status;
  const parsed = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function clearSessionCookiesSynced(): void {
  const cookies = getBrowserCookies();
  if (cookies) {
    const opts = { path: '/' };
    for (const key of AUTH_COOKIE_KEYS) {
      cookies.remove(key, opts);
    }
  }
  clearAuthCookies();
}

function refreshAccessTokenOnce(cookies: Cookies): Promise<string | null> {
  if (!inFlightRefreshPromise) {
    inFlightRefreshPromise = refreshRequest()
      .then((data) => {
        const nextToken =
          typeof data?.token === 'string' ? data.token.trim() : '';
        if (nextToken) {
          const cookieOpts = { path: '/', maxAge: COOKIE_MAX_AGE_SECONDS };
          cookies.set('accessToken', nextToken, cookieOpts);
          if (cookies.get('ssoToken')) {
            cookies.set('ssoToken', nextToken, cookieOpts);
          }
        }
        return nextToken || readCookieToken(cookies) || null;
      })
      .finally(() => {
        inFlightRefreshPromise = null;
      });
  }
  return inFlightRefreshPromise;
}

function formatRejectedResponse(response: AxiosResponse<IErrorResponse>) {
  const data = response.data;
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const existingStatus = (data as { status?: unknown }).status;
    return typeof existingStatus === 'number' && existingStatus > 0
      ? { ...data }
      : { ...data, status: response.status };
  }
  return { status: response.status };
}

const axiosInstance: AxiosInstance = axios.create({
  timeout: REQUEST_TIMEOUT_MS,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

axiosInstance.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (!config.baseURL) {
    config.baseURL = getRuntimeApiUrl();
  }
  const cookies = getBrowserCookies();
  if (cookies) {
    const accessToken = readCookieToken(cookies);

    if (accessToken && !extractRequestBearerToken(config)) {
      setAuthorizationHeader(config, accessToken);
    }
  }
  return config;
});

// Add a response interceptor
axiosInstance.interceptors.response.use(
  (response: AxiosResponse) => {
    return response;
  },
  async (error: AxiosError<IErrorResponse>) => {
    const { response } = error;
    const status = response?.status;
    const originalRequest = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;

    if (
      status === httpCode.UNAUTHENTICATED &&
      originalRequest &&
      typeof window !== 'undefined'
    ) {
      const requestUrl = (originalRequest.url || '').toLowerCase();
      const isLoginRequest = requestUrl.includes('/login');
      const isRefreshRequest =
        originalRequest.url === API_URL.REFRESH_TOKEN ||
        requestUrl.includes('refresh-token');

      if (isRefreshRequest) {
        return Promise.reject(
          response ? formatRejectedResponse(response) : error,
        );
      }

      if (!isLoginRequest) {
        const cookies = getBrowserCookies();
        const sentToken = extractRequestBearerToken(originalRequest);
        const currentToken = readCookieToken(cookies);
        const hadValidSessionToken = Boolean(sentToken);
        const matchesCurrentSession = Boolean(
          currentToken && sentToken && sentToken === currentToken,
        );
        const hasRefreshToken = Boolean(cookies?.get('refreshToken'));

        if (
          !originalRequest._retry &&
          currentToken &&
          sentToken &&
          currentToken !== sentToken
        ) {
          // Another request already refreshed the stored token while this request was in flight.
          originalRequest._retry = true;
          clearAuthorizationHeader(originalRequest);
          setAuthorizationHeader(originalRequest, currentToken);
          return axiosInstance(originalRequest);
        }

        if (hasRefreshToken && !originalRequest._retry && cookies) {
          originalRequest._retry = true;
          try {
            const refreshedToken = await refreshAccessTokenOnce(cookies);
            clearAuthorizationHeader(originalRequest);
            if (refreshedToken) {
              setAuthorizationHeader(originalRequest, refreshedToken);
            }
            return await axiosInstance(originalRequest);
          } catch (refreshError: unknown) {
            const refreshStatus = getErrorHttpStatus(refreshError);
            // Clear auth cookies ONLY if refresh endpoint explicitly rejected auth or does not exist
            // (e.g. stateless JWT backend returning 404/401/403) and the failed request used the active token.
            // Never clear cookies on transient network timeouts or 5xx errors.
            const isDefinitiveRefreshAuthFailure =
              refreshStatus === httpCode.UNAUTHENTICATED ||
              refreshStatus === httpCode.FORBIDDEN ||
              refreshStatus === httpCode.NOT_FOUND;
            if (
              isDefinitiveRefreshAuthFailure &&
              hadValidSessionToken &&
              matchesCurrentSession
            ) {
              clearSessionCookiesSynced();
            }
          }
        } else if (hadValidSessionToken && matchesCurrentSession) {
          // Only clear cookies when an authenticated request carrying the current session token
          // receives an explicit HTTP 401 (never on unauthenticated requests, network timeouts, or 5xx).
          clearSessionCookiesSynced();
        }
      }
    }

    if (response) {
      return Promise.reject(formatRejectedResponse(response));
    }
    // Handle network/timeout error without clearing auth session
    return Promise.reject(error);
  },
);

export default axiosInstance;

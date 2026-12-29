import { Cookies, getBrowserCookies } from '@/lib/cookies';
import { getRuntimeApiUrl } from '@/lib/runtime-config';

import { API_URL } from '@/constants/api-config';
import * as httpCode from '@/constants/enum/httpStatus';
import { refreshRequest } from '@/requests/auth/loginRequest';
import { clearAuthCookies } from '@/utils/auth';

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

export interface IHttpProgressEvent {
  loaded: number;
  total?: number;
}

export interface IHttpRequestConfig {
  url?: string;
  method?: string;
  baseURL?: string;
  headers?: Record<string, string | undefined>;
  params?: Record<string, unknown>;
  data?: unknown;
  timeout?: number;
  withCredentials?: boolean;
  responseType?: 'json' | 'blob' | 'text';
  signal?: AbortSignal;
  onUploadProgress?: (event: IHttpProgressEvent) => void;
  _retry?: boolean;
}

export interface IHttpResponse<T = unknown> {
  data: T;
  status: number;
  statusText: string;
  headers: Record<string, string>;
  config: IHttpRequestConfig;
}

interface IHttpClient {
  <T = unknown>(config: IHttpRequestConfig): Promise<IHttpResponse<T>>;
  request<T = unknown>(config: IHttpRequestConfig): Promise<IHttpResponse<T>>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  get<T = any>(
    url: string,
    config?: IHttpRequestConfig,
  ): Promise<IHttpResponse<T>>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  delete<T = any>(
    url: string,
    config?: IHttpRequestConfig,
  ): Promise<IHttpResponse<T>>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  post<T = any>(
    url: string,
    data?: unknown,
    config?: IHttpRequestConfig,
  ): Promise<IHttpResponse<T>>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  put<T = any>(
    url: string,
    data?: unknown,
    config?: IHttpRequestConfig,
  ): Promise<IHttpResponse<T>>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  patch<T = any>(
    url: string,
    data?: unknown,
    config?: IHttpRequestConfig,
  ): Promise<IHttpResponse<T>>;
}

export { getBrowserCookies };

let inFlightRefreshPromise: Promise<string | null> | null = null;

function readCookieToken(cookies?: Cookies): string {
  if (!cookies) return '';
  const raw = cookies.get('accessToken') || cookies.get('ssoToken');
  if (typeof raw === 'string') return raw.trim();
  return raw ? String(raw).trim() : '';
}

function findHeaderKey(
  headers: Record<string, string | undefined>,
  targetLower: string,
): string | undefined {
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === targetLower) return key;
  }
  return undefined;
}

function getHeader(
  headers: Record<string, string | undefined> | undefined,
  name: string,
): string {
  if (!headers) return '';
  const key = findHeaderKey(headers, name.toLowerCase());
  const val = key ? headers[key] : undefined;
  return typeof val === 'string' ? val : '';
}

function setHeader(
  headers: Record<string, string | undefined>,
  name: string,
  value: string,
): void {
  const existing = findHeaderKey(headers, name.toLowerCase());
  if (existing && existing !== name) {
    delete headers[existing];
  }
  headers[name] = value;
}

function deleteHeader(
  headers: Record<string, string | undefined>,
  name: string,
): void {
  const existing = findHeaderKey(headers, name.toLowerCase());
  if (existing) {
    delete headers[existing];
  }
}

function extractRequestBearerToken(config?: IHttpRequestConfig): string {
  const rawAuth = getHeader(config?.headers, 'authorization').trim();
  if (/^bearer\s+/i.test(rawAuth)) {
    return rawAuth.replace(/^bearer\s+/i, '').trim();
  }
  return '';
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

function formatRejectedResponse(status: number, data: unknown) {
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const existingStatus = (data as { status?: unknown }).status;
    return typeof existingStatus === 'number' && existingStatus > 0
      ? { ...(data as Record<string, unknown>) }
      : { ...(data as Record<string, unknown>), status };
  }
  return { status };
}

function buildRequestUrl(config: IHttpRequestConfig): string {
  const rawUrl = config.url || '';
  const base = config.baseURL || getRuntimeApiUrl();
  let fullUrl = /^https?:\/\//i.test(rawUrl)
    ? rawUrl
    : `${base.replace(/\/+$/, '')}${rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`}`;

  if (config.params && typeof config.params === 'object') {
    const queryIdx = fullUrl.indexOf('?');
    const basePart = queryIdx >= 0 ? fullUrl.slice(0, queryIdx) : fullUrl;
    const searchParams = new URLSearchParams(
      queryIdx >= 0 ? fullUrl.slice(queryIdx + 1) : '',
    );
    for (const [k, v] of Object.entries(config.params)) {
      if (v === undefined || v === null) continue;
      searchParams.set(k, String(v));
    }
    const qs = searchParams.toString();
    fullUrl = qs ? `${basePart}?${qs}` : basePart;
  }

  return fullUrl;
}

function parseJsonOrText(text: string): unknown {
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function headersToRecord(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key.toLowerCase()] = value;
  });
  return out;
}

function parseXhrHeaders(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw) return out;
  for (const line of raw.split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const val = line.slice(idx + 1).trim();
    if (key) out[key] = val;
  }
  return out;
}

function executeWithXhr<T>(
  url: string,
  method: string,
  headers: Record<string, string | undefined>,
  body: BodyInit | null,
  config: IHttpRequestConfig,
): Promise<IHttpResponse<T>> {
  return new Promise<IHttpResponse<T>>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    xhr.withCredentials = config.withCredentials !== false;
    xhr.timeout = config.timeout ?? REQUEST_TIMEOUT_MS;
    if (config.responseType === 'blob') {
      xhr.responseType = 'blob';
    }

    for (const [key, val] of Object.entries(headers)) {
      if (val !== undefined) {
        xhr.setRequestHeader(key, val);
      }
    }

    if (config.onUploadProgress && xhr.upload) {
      xhr.upload.onprogress = (ev) => {
        config.onUploadProgress?.({
          loaded: ev.loaded,
          total: ev.lengthComputable ? ev.total : undefined,
        });
      };
    }

    const onAbort = () => {
      xhr.abort();
    };
    if (config.signal) {
      if (config.signal.aborted) {
        reject(new DOMException('Aborted', 'AbortError'));
        return;
      }
      config.signal.addEventListener('abort', onAbort, { once: true });
    }

    const cleanup = () => {
      config.signal?.removeEventListener('abort', onAbort);
    };

    xhr.onload = () => {
      cleanup();
      const responseHeaders = parseXhrHeaders(xhr.getAllResponseHeaders());
      const data =
        config.responseType === 'blob'
          ? (xhr.response as T)
          : (parseJsonOrText(xhr.responseText) as T);
      resolve({
        data,
        status: xhr.status,
        statusText: xhr.statusText,
        headers: responseHeaders,
        config,
      });
    };

    xhr.onerror = () => {
      cleanup();
      reject(new Error('Network Error'));
    };

    xhr.ontimeout = () => {
      cleanup();
      reject(new Error('Request timeout'));
    };

    xhr.onabort = () => {
      cleanup();
      reject(new DOMException('Aborted', 'AbortError'));
    };

    xhr.send(body as XMLHttpRequestBodyInit | null);
  });
}

async function executeRawRequest<T>(
  config: IHttpRequestConfig,
): Promise<IHttpResponse<T>> {
  const method = (config.method || 'GET').toUpperCase();
  const url = buildRequestUrl(config);
  const headers: Record<string, string | undefined> = {
    'Content-Type': 'application/json',
    ...config.headers,
  };

  let body: BodyInit | null = null;
  if (config.data !== undefined && config.data !== null) {
    if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
      deleteHeader(headers, 'content-type');
      body = config.data;
    } else if (
      typeof config.data === 'string' ||
      config.data instanceof Blob ||
      config.data instanceof ArrayBuffer ||
      config.data instanceof URLSearchParams
    ) {
      body = config.data;
    } else {
      body = JSON.stringify(config.data);
    }
  } else if (method === 'GET' || method === 'HEAD') {
    deleteHeader(headers, 'content-type');
  }

  if (config.onUploadProgress && typeof XMLHttpRequest !== 'undefined') {
    return executeWithXhr<T>(url, method, headers, body, config);
  }

  const controller = new AbortController();
  const timeoutMs = config.timeout ?? REQUEST_TIMEOUT_MS;
  const timer =
    timeoutMs > 0
      ? setTimeout(() => {
          controller.abort();
        }, timeoutMs)
      : undefined;

  const externalSignal = config.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  try {
    const cleanHeaders: Record<string, string> = {};
    for (const [k, v] of Object.entries(headers)) {
      if (v !== undefined) {
        cleanHeaders[k] = v;
      }
    }

    const response = await fetch(url, {
      method,
      headers: cleanHeaders,
      body: method === 'GET' || method === 'HEAD' ? undefined : body,
      credentials: config.withCredentials === false ? 'same-origin' : 'include',
      signal: controller.signal,
    });

    let data: unknown;
    if (config.responseType === 'blob') {
      data = response.ok
        ? await response.blob()
        : parseJsonOrText(await response.text().catch(() => ''));
    } else if (config.responseType === 'text') {
      data = await response.text();
    } else {
      const text = await response.text();
      data = parseJsonOrText(text);
    }

    return {
      data: data as T,
      status: response.status,
      statusText: response.statusText,
      headers: headersToRecord(response.headers),
      config,
    };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

async function performRequest<T = unknown>(
  rawConfig: IHttpRequestConfig,
): Promise<IHttpResponse<T>> {
  const reqHeaders: Record<string, string | undefined> = {
    ...rawConfig.headers,
  };
  const config: IHttpRequestConfig = {
    ...rawConfig,
    baseURL: rawConfig.baseURL || getRuntimeApiUrl(),
    headers: reqHeaders,
  };

  const cookies = getBrowserCookies();
  if (cookies) {
    const accessToken = readCookieToken(cookies);
    if (accessToken && !extractRequestBearerToken(config)) {
      setHeader(reqHeaders, 'Authorization', `Bearer ${accessToken}`);
    }
  }

  const response = await executeRawRequest<T>(config);
  if (response.status >= 200 && response.status < 300) {
    return response;
  }

  const status = response.status;
  if (status === httpCode.UNAUTHENTICATED && typeof window !== 'undefined') {
    const requestUrl = (config.url || '').toLowerCase();
    const isLoginRequest = requestUrl.includes('/login');
    const isRefreshRequest =
      config.url === API_URL.REFRESH_TOKEN ||
      requestUrl.includes('refresh-token');

    if (isRefreshRequest) {
      throw formatRejectedResponse(status, response.data);
    }

    if (!isLoginRequest) {
      const sentToken = extractRequestBearerToken(config);
      const currentToken = readCookieToken(cookies);
      const hadValidSessionToken = Boolean(sentToken);
      const matchesCurrentSession = Boolean(
        currentToken && sentToken && sentToken === currentToken,
      );
      const hasRefreshToken = Boolean(cookies?.get('refreshToken'));

      if (
        !config._retry &&
        currentToken &&
        sentToken &&
        currentToken !== sentToken
      ) {
        const retryHeaders: Record<string, string | undefined> = {
          ...config.headers,
        };
        deleteHeader(retryHeaders, 'Authorization');
        setHeader(retryHeaders, 'Authorization', `Bearer ${currentToken}`);
        return performRequest<T>({
          ...config,
          _retry: true,
          headers: retryHeaders,
        });
      }

      if (hasRefreshToken && !config._retry && cookies) {
        const retryHeaders: Record<string, string | undefined> = {
          ...config.headers,
        };
        const retryConfig: IHttpRequestConfig = {
          ...config,
          _retry: true,
          headers: retryHeaders,
        };
        try {
          const refreshedToken = await refreshAccessTokenOnce(cookies);
          deleteHeader(retryHeaders, 'Authorization');
          if (refreshedToken) {
            setHeader(
              retryHeaders,
              'Authorization',
              `Bearer ${refreshedToken}`,
            );
          }
          return await performRequest<T>(retryConfig);
        } catch (refreshError: unknown) {
          const refreshStatus = getErrorHttpStatus(refreshError);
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
        clearSessionCookiesSynced();
      }
    }
  }

  throw formatRejectedResponse(status, response.data);
}

const axiosInstance = (<T = unknown>(config: IHttpRequestConfig) =>
  performRequest<T>(config)) as IHttpClient;

axiosInstance.request = performRequest;
axiosInstance.get = (url, config) =>
  performRequest({ ...config, method: 'GET', url });
axiosInstance.delete = (url, config) =>
  performRequest({ ...config, method: 'DELETE', url });
axiosInstance.post = (url, data, config) =>
  performRequest({ ...config, method: 'POST', url, data });
axiosInstance.put = (url, data, config) =>
  performRequest({ ...config, method: 'PUT', url, data });
axiosInstance.patch = (url, data, config) =>
  performRequest({ ...config, method: 'PATCH', url, data });

export default axiosInstance;

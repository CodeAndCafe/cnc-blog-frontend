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

const axiosInstance: AxiosInstance = axios.create({
  timeout: 60000,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

axiosInstance.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (!config.baseURL) {
    config.baseURL = getRuntimeApiUrl();
  }
  if (typeof window !== 'undefined') {
    const cookies = new Cookies();
    const accessToken = cookies.get('accessToken') || cookies.get('ssoToken');

    if (accessToken && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${accessToken}`;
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
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
    };
    const hasRefreshToken =
      typeof window !== 'undefined' &&
      Boolean(new Cookies().get('refreshToken'));

    if (
      status === httpCode.UNAUTHENTICATED &&
      originalRequest &&
      hasRefreshToken
    ) {
      // Prevent infinite loop (call back hell) if refresh_token request itself gets 401
      if (originalRequest.url === API_URL.REFRESH_TOKEN) {
        return Promise.reject(error);
      }

      // If another request has been tried, reject it immediately.
      if (originalRequest._retry) return Promise.reject(error);
      originalRequest._retry = true;

      try {
        await refreshRequest();
        return axiosInstance(originalRequest);
      } catch (refreshError) {
        console.log(refreshError);
      }
    } else if (
      status === httpCode.UNAUTHENTICATED &&
      typeof window !== 'undefined' &&
      !originalRequest?.url?.toLowerCase().includes('/login')
    ) {
      clearAuthCookies();
    }
    if (response) {
      return Promise.reject(response.data);
    }
    // Handle the error
    return Promise.reject(error);
  },
);

export default axiosInstance;

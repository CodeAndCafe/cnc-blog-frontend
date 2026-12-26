import axios from '@/lib/axios';

import { API_URL } from '@/constants/api-config';

import type { ILoginResponse, IUserProfile } from '@/types/model/auth';

export const loginRequest = (data: { username: string; password: string }) => {
  return axios
    .post<ILoginResponse>(API_URL.LOGIN, data)
    .then((res) => res.data);
};

export const getProfileRequest = (token?: string) => {
  return axios
    .get<IUserProfile>(
      API_URL.USER_PROFILE,
      token
        ? {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        : undefined,
    )
    .then((res) => res.data);
};

export const refreshRequest = () => {
  return axios
    .post<ILoginResponse>(API_URL.REFRESH_TOKEN)
    .then((res) => res.data);
};

export const forgotPasswordRequest = (data: {
  email: string;
  locale?: string;
}) => {
  return axios
    .post<{ message: string; sent: boolean }>(API_URL.FORGOT_PASSWORD, data)
    .then((res) => res.data);
};

export const resetPasswordRequest = (data: {
  token: string;
  password: string;
  confirmPassword: string;
  locale?: string;
}) => {
  return axios
    .post<{ message: string }>(API_URL.RESET_PASSWORD, data)
    .then((res) => res.data);
};

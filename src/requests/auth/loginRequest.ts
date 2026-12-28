import axios from '@/lib/axios';

import { API_URL } from '@/constants/api-config';

import type {
  ILoginResponse,
  IRegisterPayload,
  IRegisterResponse,
  IResendVerificationPayload,
  IResendVerificationResponse,
  IUserProfile,
  IVerifyEmailResponse,
} from '@/types/model/auth';

export const loginRequest = (data: { username: string; password: string }) => {
  return axios
    .post<ILoginResponse>(API_URL.LOGIN, data)
    .then((res) => res.data);
};

export const registerRequest = (data: IRegisterPayload) => {
  return axios
    .post<IRegisterResponse>(API_URL.CREATE_USER, data)
    .then((res) => res.data);
};

export const verifyEmailRequest = (token: string, locale?: string) => {
  return axios
    .post<IVerifyEmailResponse>(API_URL.VERIFY_EMAIL, {
      token,
      ...(locale ? { locale } : {}),
    })
    .then((res) => res.data);
};

export const resendVerificationRequest = (
  payload: IResendVerificationPayload,
) => {
  return axios
    .post<IResendVerificationResponse>(API_URL.RESEND_VERIFICATION, payload)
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

import axios from '@/lib/axios';

import { API_URL } from '@/constants/api-config';

import type { ILogoutResponse } from '@/types/model/auth';

export const logoutRequest = () => {
  return axios.get<ILogoutResponse>(API_URL.AUTH_LOGOUT).then((res) => res);
};

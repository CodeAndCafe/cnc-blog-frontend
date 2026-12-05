import axios from '@/lib/axios';

import { API_URL } from '@/constants/api-config';

import type {
  ICvEnvelopeResponse,
  ICvSaveResponse,
  ICvUpdatePayload,
} from '@/types/model/cv';

export const getPublicCvRequest = (username: string) => {
  return axios
    .get<ICvEnvelopeResponse>(
      `${API_URL.PUBLIC_CV}/${encodeURIComponent(username)}`,
    )
    .then((res) => res.data);
};

export const getMyCvRequest = () => {
  return axios.get<ICvEnvelopeResponse>(API_URL.MY_CV).then((res) => res.data);
};

export const saveMyCvRequest = (payload: ICvUpdatePayload) => {
  return axios
    .put<ICvSaveResponse>(API_URL.MY_CV, payload)
    .then((res) => res.data);
};

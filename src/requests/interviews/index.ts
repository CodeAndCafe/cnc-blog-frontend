import axios from '@/lib/axios';

import { API_URL } from '@/constants/api-config';

import type {
  ICreateInterviewPayload,
  IInterviewHelpfulResponse,
  IInterviewItem,
  IInterviewListParams,
  IInterviewListResponse,
  IInterviewMutationResponse,
} from '@/types/model/interview';

export const getInterviewsRequest = (params?: IInterviewListParams) => {
  const query: Record<string, string> = {};
  if (params?.search?.trim()) query.search = params.search.trim();
  if (params?.difficulty && params.difficulty !== 'all') {
    query.difficulty = params.difficulty;
  }
  if (params?.outcome && params.outcome !== 'all') {
    query.outcome = params.outcome;
  }
  if (params?.tag && params.tag !== 'all') {
    query.tag = params.tag;
  }
  if (params?.sort) {
    query.sort = params.sort;
  }

  return axios
    .get<IInterviewListResponse>(API_URL.INTERVIEWS, { params: query })
    .then((res) => res.data);
};

export const getInterviewDetailRequest = (idOrSlug: string) => {
  return axios
    .get<IInterviewItem>(
      `${API_URL.INTERVIEWS}/${encodeURIComponent(idOrSlug)}`,
    )
    .then((res) => res.data);
};

export const createInterviewRequest = (payload: ICreateInterviewPayload) => {
  return axios
    .post<IInterviewMutationResponse>(API_URL.INTERVIEWS, payload)
    .then((res) => res.data);
};

export const updateInterviewRequest = (
  idOrSlug: string,
  payload: ICreateInterviewPayload,
) => {
  return axios
    .put<IInterviewMutationResponse>(
      `${API_URL.INTERVIEWS}/${encodeURIComponent(idOrSlug)}`,
      payload,
    )
    .then((res) => res.data);
};

export const deleteInterviewRequest = (idOrSlug: string) => {
  return axios
    .delete<{ message: string }>(
      `${API_URL.INTERVIEWS}/${encodeURIComponent(idOrSlug)}`,
    )
    .then((res) => res.data);
};

export const toggleInterviewHelpfulRequest = (idOrSlug: string) => {
  return axios
    .post<IInterviewHelpfulResponse>(
      `${API_URL.INTERVIEWS}/${encodeURIComponent(idOrSlug)}/helpful`,
    )
    .then((res) => res.data);
};

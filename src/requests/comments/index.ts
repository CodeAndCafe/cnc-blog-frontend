import axios from '@/lib/axios';

import { API_URL } from '@/constants/api-config';

import type {
  ICommentLikeResponse,
  ICommentListResponse,
  ICommentMutationResponse,
  ICreateCommentPayload,
  IDeleteCommentResponse,
  IUpdateCommentPayload,
} from '@/types/model/comment';

const getApiBaseUrl = (): string =>
  (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(
    /\/+$/,
    '',
  );

export const getPostCommentsRequest = (postRef: string) => {
  return axios
    .get<ICommentListResponse>(
      `${API_URL.POSTS}/${encodeURIComponent(postRef)}/comments`,
    )
    .then((res) => res.data);
};

export const createPostCommentRequest = (
  postRef: string,
  payload: ICreateCommentPayload,
) => {
  return axios
    .post<ICommentMutationResponse>(
      `${API_URL.POSTS}/${encodeURIComponent(postRef)}/comments`,
      payload,
    )
    .then((res) => res.data);
};

export const updateCommentRequest = (
  commentId: string,
  payload: IUpdateCommentPayload,
) => {
  return axios
    .put<ICommentMutationResponse>(
      `${API_URL.COMMENTS}/${encodeURIComponent(commentId)}`,
      payload,
    )
    .then((res) => res.data);
};

export const deleteCommentRequest = (commentId: string) => {
  return axios
    .delete<IDeleteCommentResponse>(
      `${API_URL.COMMENTS}/${encodeURIComponent(commentId)}`,
    )
    .then((res) => res.data);
};

export const toggleCommentLikeRequest = (commentId: string) => {
  return axios
    .post<ICommentLikeResponse>(
      `${API_URL.COMMENTS}/${encodeURIComponent(commentId)}/like`,
    )
    .then((res) => res.data);
};

export const getPostCommentsStreamUrl = (postRef: string): string => {
  return `${getApiBaseUrl()}${API_URL.POSTS}/${encodeURIComponent(postRef)}/comments/stream`;
};

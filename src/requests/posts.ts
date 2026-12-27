import axios from '@/lib/axios';
import { invalidateClientPostCache } from '@/lib/posts-client-cache';

import { API_URL } from '@/constants/api-config';

import type {
  ICreatePostPayload,
  IDeletePostResponse,
  IMyPostsResponse,
  IPostItemDetail,
  IPostList,
  IUpdatePostPayload,
  IUpdatePostResponse,
} from '@/types/model/posts';

export const getPostsRequest = (pageNumber: number, pageSize: number) => {
  return axios
    .get<IPostList>(API_URL.POSTS, {
      params: { pageNumber, pageSize },
    })
    .then((res) => res.data);
};

export const getMyPostsRequest = () => {
  return axios.get<IMyPostsResponse>(API_URL.MY_POSTS).then((res) => res.data);
};

export const getPostDetailRequest = (parramDetail: string | string[]) => {
  const raw = Array.isArray(parramDetail) ? parramDetail[0] : parramDetail;
  const encoded = encodeURIComponent((raw || '').trim());
  return axios
    .get<IPostItemDetail>(`${API_URL.POSTS}/${encoded}`)
    .then((res) => res.data);
};

export const createPostRequest = (data: ICreatePostPayload) => {
  return axios.post(API_URL.POSTS, data).then((res) => {
    invalidateClientPostCache();
    return res.data;
  });
};

export const updatePostRequest = (
  postIdOrSlug: string,
  data: IUpdatePostPayload,
) => {
  const encoded = encodeURIComponent(postIdOrSlug.trim());
  return axios
    .put<IUpdatePostResponse>(`${API_URL.POSTS}/${encoded}`, data)
    .then((res) => {
      invalidateClientPostCache();
      return res.data;
    });
};

export const deletePostRequest = (postIdOrSlug: string) => {
  const encoded = encodeURIComponent(postIdOrSlug.trim());
  return axios
    .delete<IDeletePostResponse>(`${API_URL.POSTS}/${encoded}`)
    .then((res) => {
      invalidateClientPostCache();
      return res.data;
    });
};

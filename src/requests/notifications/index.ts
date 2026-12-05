import axios from '@/lib/axios';

import { API_URL } from '@/constants/api-config';

import type {
  IMarkAllNotificationsReadResponse,
  IMarkNotificationReadResponse,
  INotificationListResponse,
} from '@/types/model/notification';

const getApiBaseUrl = (): string =>
  (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(
    /\/+$/,
    '',
  );

export const getNotificationsRequest = (limit = 30) => {
  return axios
    .get<INotificationListResponse>(API_URL.NOTIFICATIONS, {
      params: { limit },
    })
    .then((res) => res.data);
};

export const markNotificationReadRequest = (notificationId: string) => {
  return axios
    .patch<IMarkNotificationReadResponse>(
      `${API_URL.NOTIFICATIONS}/${encodeURIComponent(notificationId)}/read`,
    )
    .then((res) => res.data);
};

export const markAllNotificationsReadRequest = () => {
  return axios
    .post<IMarkAllNotificationsReadResponse>(`${API_URL.NOTIFICATIONS}/read-all`)
    .then((res) => res.data);
};

export const getNotificationsStreamUrl = (token: string): string => {
  return `${getApiBaseUrl()}${API_URL.NOTIFICATIONS}/stream?token=${encodeURIComponent(token)}`;
};

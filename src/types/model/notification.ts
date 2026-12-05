export type NotificationKind =
  | 'reply'
  | 'mention'
  | 'post_comment'
  | 'comment_like';

export interface INotificationActor {
  id: string;
  username: string;
  fullName: string;
  avatarUrl: string;
}

export interface INotificationItem {
  id: string;
  kind: NotificationKind;
  actor: INotificationActor;
  postId: string;
  postSlug: string;
  postTitle: string;
  commentId: string;
  preview: string;
  isRead: boolean;
  createdAt: string;
}

export interface INotificationListResponse {
  unreadCount: number;
  notifications: INotificationItem[];
}

export interface IMarkNotificationReadResponse {
  id: string;
  isRead: boolean;
  unreadCount: number;
}

export interface IMarkAllNotificationsReadResponse {
  unreadCount: number;
}

export type NotificationStreamEventKind =
  | 'notification_created'
  | 'notification_read'
  | 'notifications_read_all';

export interface INotificationStreamConnectedEvent {
  unreadCount: number;
}

export interface INotificationStreamEvent {
  kind: NotificationStreamEventKind;
  unreadCount: number;
  notification?: INotificationItem;
  notificationId?: string;
}

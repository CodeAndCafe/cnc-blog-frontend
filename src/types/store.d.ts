export interface IUserState {
  user: IUser;
}

export interface IUser {
  postId: IPost;
  userId: string | null;
  username?: string | null;
  fullName?: string | null;
  avatarImageUrl?: string | null;
}

export interface IPost {
  id?: string | null;
  name: string | null;
}

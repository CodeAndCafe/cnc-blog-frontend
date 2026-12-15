export type PostLocale = 'vi' | 'en' | 'ja';

export interface IPostTranslation {
  title: string;
  description: string;
  content?: string;
}

export type IPostTranslations = Partial<Record<PostLocale, IPostTranslation>>;

export interface IPostAuthorProfile {
  id: string;
  username: string;
  fullName: string;
  avatarUrl: string;
}

export interface IPostItem {
  id: string;
  _id?: string;
  post_id?: string;
  slug?: string;
  user_id?: string;
  authorProfile?: IPostAuthorProfile;
  createdAt: string;
  updatedAt?: string;
  title: string;
  description: string;
  image: string;
  categories: string[];
  defaultLocale?: PostLocale;
  availableLocales?: PostLocale[];
  translations?: IPostTranslations;
  isOwner?: boolean;
  canEdit?: boolean;
}

export interface IPostItemDetail {
  id: string;
  _id?: string;
  post_id?: string;
  slug?: string;
  user_id?: string;
  author: string;
  authorProfile?: IPostAuthorProfile;
  createdAt: string;
  updatedAt?: string;
  title: string;
  description: string;
  image: string;
  categories: string[];
  content: string;
  defaultLocale?: PostLocale;
  availableLocales?: PostLocale[];
  translations?: IPostTranslations;
  isOwner?: boolean;
  canEdit?: boolean;
}

export interface IPostType {
  postItems: {
    id?: number | string;
    _id?: string;
    post_id?: string;
    slug?: string;
    user_id?: string;
    authorProfile?: IPostAuthorProfile;
    createdAt?: string;
    updatedAt?: string;
    title?: string;
    description?: string;
    image?: string;
    categories?: string[];
    defaultLocale?: PostLocale;
    availableLocales?: PostLocale[];
    translations?: IPostTranslations;
    isOwner?: boolean;
    canEdit?: boolean;
  };
  customClass?: string;
  onClick?: () => void;
}

export interface IPostList {
  currentPage: number;
  posts: IPostItem[];
  totalPage: number;
  totalPosts: number;
}

export interface IMyPostsResponse {
  posts: IPostItem[];
}

export interface ICreatePostPayload {
  title: string;
  description: string;
  image: string;
  categories: string[];
  content: string;
  defaultLocale?: PostLocale;
  availableLocales?: PostLocale[];
  translations?: IPostTranslations;
  user_id?: string;
  status: number;
}

export interface IUpdatePostPayload {
  title: string;
  description: string;
  image?: string;
  categories?: string[];
  content: string;
  defaultLocale?: PostLocale;
  availableLocales?: PostLocale[];
  translations?: IPostTranslations;
}

export interface IUpdatePostResponse {
  message: string;
  post: IPostItemDetail;
}

export interface IDeletePostResponse {
  message: string;
  deleted?: boolean;
  postId?: string;
  slug?: string;
}

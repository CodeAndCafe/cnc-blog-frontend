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
  title: string;
  description: string;
  image: string;
  categories: string[];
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
  title: string;
  description: string;
  image: string;
  categories: string[];
  content: string;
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
    title?: string;
    description?: string;
    image?: string;
    categories?: string[];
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

export interface ICreatePostPayload {
  title: string;
  description: string;
  image: string;
  categories: string[];
  content: string;
  user_id?: string;
  status: number;
}

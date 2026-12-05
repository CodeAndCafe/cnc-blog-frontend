'use client';
import dayjs from 'dayjs';
import { ArrowLeft } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import '@/styles/components/blog-detail.scss';

import BaseTab from '@/components/base/BaseTab';
import PostShareActions from '@/components/chat/PostShareActions';
import PostCommentsSection from '@/components/comments/PostCommentsSection';
import PostBlog from '@/components/post-blog';
import { Skeleton } from '@/components/ui/skeleton';

import { updatePostId } from '@/store/auth.store';

import { getPostDetailRequest, getPostsRequest } from '@/requests/posts';
import { isApiError } from '@/utils/error';

import { IPostItem, IPostItemDetail } from '@/types/model/posts';
import { IUserState } from '@/types/store';

export default function BlogDetail() {
  const router = useRouter();
  const parrams = useParams();
  const dispatch = useDispatch();
  const [listPost, setListPost] = useState<IPostItem[]>([]);
  const postBlogId = useSelector((state: IUserState) => state.user.postId);
  const [listPostDetail, setListPostDetail] = useState<IPostItemDetail>();
  const [isDetailLoading, setIsDetailLoading] = useState(true);
  const [isRecentLoading, setIsRecentLoading] = useState(true);
  const [dialogList, setDialogList] = useState({
    visible: false,
    message: '',
    title: '',
    submitBtn: 'OK',
    cancelBtn: 'Cancel',
  });

  const formatDate = (date: string) => {
    return dayjs(date).format('dddd, D MMM YYYY');
  };

  const getPosts = async () => {
    setIsRecentLoading(true);
    try {
      const response = await getPostsRequest(1, 3);
      setListPost(response?.posts || []);
    } catch (error: unknown) {
      setDialogList((prev) => ({
        ...prev,
        visible: false,
      }));
      let message = '';
      if (isApiError(error)) {
        message = error.message;
      }
      setDialogList((prev) => ({
        ...prev,
        title: 'Error',
        visible: true,
        message,
      }));
    } finally {
      setIsRecentLoading(false);
    }
  };

  const getPostDetail = useCallback(async () => {
    setIsDetailLoading(true);
    try {
      const parramDetail =
        postBlogId.name !== parrams?.blogId ? parrams?.blogId : postBlogId.name;
      const response = await getPostDetailRequest(parramDetail);
      setListPostDetail(response);
    } catch (error: unknown) {
      setDialogList((prev) => ({
        ...prev,
        visible: false,
      }));
      let message = '';
      if (isApiError(error)) {
        message = error.message;
      }
      setDialogList((prev) => ({
        ...prev,
        title: 'Error',
        visible: true,
        message,
      }));
    } finally {
      setIsDetailLoading(false);
    }
  }, [postBlogId.name, parrams.blogId]);

  const handleBlogDetail = (title: string, id: string) => {
    const updatedUserInfo = {
      id: id,
      name: title,
    };
    dispatch(updatePostId({ ...updatedUserInfo }));
    router.push(`/blogs/${title}`);
  };

  useEffect(() => {
    getPostDetail();
  }, [getPostDetail]);

  useEffect(() => {
    getPosts();
  }, []);

  return (
    <main className="blog-detail">
      <article className="post-detail">
        <button
          type="button"
          className="back-link"
          onClick={() => router.push('/')}
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to all posts</span>
        </button>

        {isDetailLoading ? (
          <div className="flex flex-col gap-5">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-10 w-4/5" />
            <Skeleton className="h-14 w-full" />
            <div className="flex gap-2">
              <Skeleton className="h-6 w-16 rounded-full" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
            <Skeleton className="aspect-[16/9] w-full max-w-full rounded-xl" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : (
          listPostDetail && (
            <>
              <div className="post-date">
                {formatDate(listPostDetail.createdAt)}
              </div>
              <h1 className="post-title">{listPostDetail.title}</h1>
              {listPostDetail.description && (
                <p className="post-description">{listPostDetail.description}</p>
              )}
              {!!listPostDetail?.categories?.length && (
                <div className="post-category">
                  {listPostDetail.categories.map((item, index) => (
                    <BaseTab key={`${item}-${index}`} name={item} />
                  ))}
                </div>
              )}
              <PostShareActions post={listPostDetail} variant="detail" />
              {listPostDetail.image && (
                <img
                  className="post-cover"
                  src={listPostDetail.image}
                  alt={listPostDetail.title}
                />
              )}
              <div
                className="post-content"
                dangerouslySetInnerHTML={{ __html: listPostDetail.content }}
              ></div>
              <PostCommentsSection
                postId={listPostDetail.id || listPostDetail._id || ''}
                postSlug={listPostDetail.slug || ''}
                postAuthorId={listPostDetail.user_id}
              />
            </>
          )
        )}
      </article>

      <aside className="recent-post">
        <h2 className="title">Recent blog posts</h2>
        <div className="recent-content">
          {isRecentLoading
            ? Array.from({ length: 2 }).map((_, idx) => (
                <div key={idx} className="flex flex-col gap-3 p-3">
                  <Skeleton className="h-[165px] w-full rounded-xl" />
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-6 w-4/5" />
                </div>
              ))
            : listPost?.map((item: IPostItem, index: number) => (
                <PostBlog
                  key={item.id ?? item._id ?? `${item.title}-${index}`}
                  postItems={item}
                  customClass={`post-${index}`}
                  onClick={() =>
                    handleBlogDetail(item.title, item.id || item._id || '')
                  }
                />
              ))}
        </div>
      </aside>
    </main>
  );
}

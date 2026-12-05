'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch } from 'react-redux';

import '@/styles/home.scss';

import PostBlog from '@/components/post-blog';
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';

import { updatePostId } from '@/store/auth.store';

import { getPostsRequest } from '@/requests/posts';
import { isApiError } from '@/utils/error';

import { IPostItem } from '@/types/model/posts';

export default function Home() {
  const router = useRouter();
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [recentPosts, setRecentPots] = useState<IPostItem[]>([]);
  const [listPost, setListPost] = useState<IPostItem[]>([]);
  const [isRecentLoading, setIsRecentLoading] = useState(true);
  const [isListLoading, setIsListLoading] = useState(true);
  const [activeCurrentPage, setActiveCurrentPage] = useState(1);
  const [totalPage, setTotalPage] = useState(1);
  const [dialogList, setDialogList] = useState({
    visible: false,
    message: '',
    title: '',
    submitBtn: 'OK',
    cancelBtn: 'Cancel',
  });

  const getRecentPosts = async () => {
    setIsRecentLoading(true);
    try {
      const response = await getPostsRequest(1, 3);
      setRecentPots(response?.posts || []);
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

  const getPosts = async (page = 1, perPage = 6) => {
    setIsListLoading(true);
    try {
      const response = await getPostsRequest(page, perPage);
      setListPost(response?.posts || []);
      const mathPerpage = Math.max(1, Math.ceil((response?.totalPosts || 0) / 6));
      setTotalPage(mathPerpage);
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
      setIsListLoading(false);
    }
  };

  const changePage = (index: number) => {
    getPosts(index + 1, 6);
    sessionStorage.setItem('currentPage', `${index + 1}`);
    setActiveCurrentPage(index + 1);
  };

  const prevPage = () => {
    getPosts(activeCurrentPage - 1, 6);
    sessionStorage.setItem('currentPage', `${activeCurrentPage - 1}`);
    setActiveCurrentPage(activeCurrentPage - 1);
  };

  const nextPage = () => {
    getPosts(activeCurrentPage + 1, 6);
    sessionStorage.setItem('currentPage', `${activeCurrentPage + 1}`);
    setActiveCurrentPage(activeCurrentPage + 1);
  };

  useEffect(() => {
    getRecentPosts();
    const storedValue = sessionStorage.getItem('currentPage');
    if (storedValue) {
      getPosts(Number(storedValue), 6);
      setActiveCurrentPage(Number(storedValue));
    } else {
      getPosts();
    }
  }, []);

  const handleBlogDetail = (title: string, id: string) => {
    const updatedUserInfo = {
      id: id,
      name: title,
    };
    dispatch(updatePostId(updatedUserInfo));
    router.push(`blogs/${title}`);
  };

  const recentCountClass = `recent-count-${Math.min(recentPosts?.length || 0, 3)}`;

  return (
    <main className="blog-page">
      <div className="blog-header">THE BLOG</div>
      <div className="blog-body">
        <section className="recent-blog-post">
          <h2 className="title">{t('pages.posts.recent_blog_posts')}</h2>
          {isRecentLoading ? (
            <div className="recent-content recent-count-3">
              <div className="post-0 flex flex-col gap-4 p-4">
                <Skeleton className="h-[260px] w-full rounded-xl" />
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-7 w-3/4" />
                <Skeleton className="h-12 w-full" />
              </div>
              <div className="post-1 flex gap-5 p-4">
                <Skeleton className="h-[155px] w-[210px] shrink-0 rounded-xl" />
                <div className="flex flex-1 flex-col gap-3">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-6 w-full" />
                  <Skeleton className="h-10 w-5/6" />
                </div>
              </div>
              <div className="post-2 flex gap-5 p-4">
                <Skeleton className="h-[155px] w-[210px] shrink-0 rounded-xl" />
                <div className="flex flex-1 flex-col gap-3">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-6 w-full" />
                  <Skeleton className="h-10 w-5/6" />
                </div>
              </div>
            </div>
          ) : (
            <div className={`recent-content ${recentCountClass}`}>
              {recentPosts?.map((item: IPostItem, index: number) => (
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
          )}
        </section>

        <section className="all-blog-post">
          <h2 className="title">All blog posts</h2>
          {isListLoading ? (
            <div className="all-content">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="flex flex-col gap-4 p-4">
                  <Skeleton className="aspect-[16/10] w-full rounded-xl" />
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-7 w-4/5" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="all-content">
                {listPost?.map((item: IPostItem, index: number) => (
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
              {!listPost.length && (
                <div className="py-12 text-center text-lg font-medium text-[var(--color-05)]">
                  No posts
                </div>
              )}
              {!!listPost.length && (
                <div className="mt-4 border-t border-[var(--border-color-01)]/30 pt-6">
                  <Pagination>
                    <PaginationContent className="flex w-full items-center justify-between gap-2">
                      <PaginationItem>
                        <PaginationPrevious
                          className={
                            activeCurrentPage <= 1
                              ? 'pointer-events-none opacity-50'
                              : 'cursor-pointer'
                          }
                          onClick={prevPage}
                        />
                      </PaginationItem>
                      <div className="pagination">
                        {Array.from({ length: totalPage }).map((_, index) => (
                          <PaginationItem key={index}>
                            <PaginationLink
                              className="cursor-pointer"
                              isActive={activeCurrentPage === index + 1}
                              onClick={() => changePage(index)}
                            >
                              {index + 1}
                            </PaginationLink>
                          </PaginationItem>
                        ))}
                      </div>
                      <PaginationItem>
                        <PaginationNext
                          className={
                            activeCurrentPage >= totalPage
                              ? 'pointer-events-none opacity-50'
                              : 'cursor-pointer'
                          }
                          onClick={nextPage}
                        />
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}

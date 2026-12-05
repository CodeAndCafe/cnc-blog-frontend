'use client';

import dayjs from 'dayjs';
import { ArrowUpRight } from 'lucide-react';

import '@/styles/components/post-blog.scss';

import PostShareActions from '@/components/chat/PostShareActions';

import BaseTab from './base/BaseTab';

import { IPostType } from '@/types/model/posts';

export default function PostBlog({
  postItems,
  customClass = '',
  onClick = () => {},
}: IPostType) {
  const formatDate = (date: string) => {
    return dayjs(date).format('dddd, D MMM YYYY');
  };

  return (
    <article className={`post group ${customClass}`} onClick={onClick}>
      {postItems.image && (
        <img
          className="post-image"
          src={postItems.image}
          alt={postItems.title || postItems.image}
        />
      )}
      <div className="post-content">
        {postItems.createdAt && (
          <div className="post-date-time">
            {formatDate(postItems.createdAt)}
          </div>
        )}
        {postItems.title && (
          <div className="post-title-row">
            <h3 className="post-title" title={postItems.title}>
              {postItems.title}
            </h3>
            <ArrowUpRight
              className="post-arrow h-5 w-5 shrink-0 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </div>
        )}
        {postItems.description && (
          <p className="post-description" title={postItems.description}>
            {postItems.description}
          </p>
        )}
        {!!postItems?.categories?.length && (
          <div className="post-category">
            {postItems.categories.map((item, index) => (
              <BaseTab key={`${item}-${index}`} name={item} />
            ))}
          </div>
        )}
        <PostShareActions post={postItems} variant="card" />
      </div>
    </article>
  );
}

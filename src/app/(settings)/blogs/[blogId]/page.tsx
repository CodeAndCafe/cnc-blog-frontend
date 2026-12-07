import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';

import {
  buildBlogPostingJsonLd,
  buildBreadcrumbJsonLd,
} from '@/lib/seo/jsonld';
import {
  fetchPostBySlugServer,
  fetchRecentPostsServer,
} from '@/lib/seo/server-fetch';
import {
  getSiteUrl,
  isReservedUsername,
  resolveAbsoluteMediaUrl,
  SITE_DESCRIPTION,
  SITE_NAME,
  stripHtml,
  toAbsoluteUrl,
  truncateDescription,
} from '@/lib/seo/site';

import { JsonLd } from '@/components/seo/JsonLd';

import BlogDetailClient from './BlogDetailClient';

import type { IPostItemDetail } from '@/types/model/posts';

export const dynamic = 'force-dynamic';

interface BlogDetailPageProps {
  params: {
    blogId: string;
  };
}

function decodeRouteParam(raw: string): string {
  try {
    return decodeURIComponent(raw || '').trim();
  } catch {
    return (raw || '').trim();
  }
}

export async function generateMetadata({
  params,
}: BlogDetailPageProps): Promise<Metadata> {
  const decodedSlug = decodeRouteParam(params.blogId);
  if (!decodedSlug) {
    return {
      title: 'Article Not Found',
      robots: { index: false, follow: false },
    };
  }

  const { status, data: post } = await fetchPostBySlugServer(decodedSlug);
  if (status === 404 || !post) {
    return {
      title: status === 404 ? 'Article Not Found' : 'Article',
      robots: { index: false, follow: false },
    };
  }

  const canonicalSlug = (post.slug || decodedSlug).trim();
  const canonicalPath = `/blogs/${encodeURIComponent(canonicalSlug)}`;
  const canonicalUrl = toAbsoluteUrl(canonicalPath);

  const description = truncateDescription(
    stripHtml(post.description) || stripHtml(post.content) || SITE_DESCRIPTION,
    160,
  );
  const coverUrl = resolveAbsoluteMediaUrl(post.image);

  const postWithDates = post as IPostItemDetail & { updatedAt?: string };
  const authorUsername = post.authorProfile?.username?.trim() || '';
  const authorName =
    post.authorProfile?.fullName?.trim() ||
    authorUsername ||
    post.author?.trim() ||
    SITE_NAME;
  const authorUrl =
    authorUsername && !isReservedUsername(authorUsername)
      ? toAbsoluteUrl(`/${encodeURIComponent(authorUsername)}`)
      : undefined;

  const categories = Array.isArray(post.categories)
    ? post.categories.map((cat) => cat.trim()).filter(Boolean)
    : [];

  return {
    title: post.title,
    description,
    keywords: categories.length > 0 ? categories : undefined,
    authors: [
      authorUrl ? { name: authorName, url: authorUrl } : { name: authorName },
    ],
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: 'article',
      url: canonicalUrl,
      siteName: SITE_NAME,
      title: post.title,
      description,
      publishedTime: post.createdAt || undefined,
      modifiedTime: postWithDates.updatedAt || post.createdAt || undefined,
      authors: [authorName],
      tags: categories.length > 0 ? categories : undefined,
      ...(coverUrl
        ? {
            images: [
              {
                url: coverUrl,
                width: 1200,
                height: 630,
                alt: post.title,
              },
            ],
          }
        : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description,
      ...(coverUrl ? { images: [coverUrl] } : {}),
    },
  };
}

export default async function BlogDetailPage({ params }: BlogDetailPageProps) {
  const decodedSlug = decodeRouteParam(params.blogId);
  if (!decodedSlug) {
    notFound();
  }

  const [postResult, recentPosts] = await Promise.all([
    fetchPostBySlugServer(decodedSlug),
    fetchRecentPostsServer(3),
  ]);

  if (postResult.status === 404) {
    notFound();
  }

  const post = postResult.data;
  const canonicalSlug = post?.slug?.trim();
  if (canonicalSlug && canonicalSlug !== decodedSlug) {
    permanentRedirect(`/blogs/${encodeURIComponent(canonicalSlug)}`);
  }

  const siteUrl = getSiteUrl();
  const canonicalPath = `/blogs/${encodeURIComponent(canonicalSlug || decodedSlug)}`;
  const initialRecentPosts =
    post !== null || recentPosts.length > 0 ? recentPosts : null;

  return (
    <>
      {post && (
        <>
          <JsonLd
            id="jsonld-blog-posting"
            data={buildBlogPostingJsonLd(post, siteUrl)}
          />
          <JsonLd
            id="jsonld-blog-breadcrumb"
            data={buildBreadcrumbJsonLd([
              { name: 'Home', url: toAbsoluteUrl('/') },
              { name: post.title, url: toAbsoluteUrl(canonicalPath) },
            ])}
          />
        </>
      )}
      <BlogDetailClient
        initialPost={post}
        initialRecentPosts={initialRecentPosts}
        slugParam={decodedSlug}
      />
    </>
  );
}

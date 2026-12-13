import { createFileRoute, notFound, redirect } from '@tanstack/react-router';

import { buildSeoHead } from '@/lib/seo/head';
import {
  buildBlogPostingJsonLd,
  buildBreadcrumbJsonLd,
} from '@/lib/seo/jsonld';
import { detectContentLanguage, extractPostKeywords } from '@/lib/seo/keywords';
import {
  DEFAULT_SITE_URL,
  normalizeSeoLocale,
  resolveAbsoluteMediaUrl,
  SITE_DESCRIPTION,
  SITE_METADATA_BY_LOCALE,
  SITE_NAME,
  stripHtml,
  truncateDescription,
} from '@/lib/seo/site';

import BlogDetailClient from '@/components/pages/BlogDetailClient';
import { JsonLd } from '@/components/seo/JsonLd';

import {
  type IBlogDetailLoaderData,
  getBlogDetailDataFn,
} from '@/server/loaders';

import type { IPostItemDetail } from '@/types/model/posts';

export const Route = createFileRoute('/blogs/$blogId/')({
  loader: async ({ params }) => {
    const result = await getBlogDetailDataFn({
      data: { blogId: params.blogId },
    });

    if (!result.slugParam || result.status === 404) {
      throw notFound();
    }

    const canonicalSlug = result.post?.slug?.trim();
    if (canonicalSlug && canonicalSlug !== result.slugParam) {
      throw redirect({
        to: '/blogs/$blogId',
        params: { blogId: canonicalSlug },
        statusCode: 308,
      });
    }

    return result;
  },
  head: ({ loaderData }) => {
    const data = loaderData as IBlogDetailLoaderData | undefined;
    if (!data || data.status === 404 || !data.post) {
      return buildSeoHead({
        title: !data || data.status === 404 ? 'Article Not Found' : 'Article',
        noIndex: true,
      });
    }

    const post = data.post;
    const siteUrl = (data.siteUrl || DEFAULT_SITE_URL).replace(/\/+$/, '');
    const canonicalSlug = (post.slug || data.slugParam).trim();
    const canonicalPath = `/blogs/${encodeURIComponent(canonicalSlug)}`;
    const canonicalUrl = `${siteUrl}${canonicalPath}`;

    const description = truncateDescription(
      stripHtml(post.description) ||
        stripHtml(post.content) ||
        SITE_DESCRIPTION,
      165,
    );
    const resolvedPostCover = resolveAbsoluteMediaUrl(post.image);
    const coverUrl = resolvedPostCover || `${canonicalUrl}/opengraph-image`;
    const isGeneratedOgImage = !resolvedPostCover;

    const postWithDates = post as IPostItemDetail & { updatedAt?: string };
    const authorUsername = post.authorProfile?.username?.trim() || '';
    const authorName =
      post.authorProfile?.fullName?.trim() ||
      authorUsername ||
      post.author?.trim() ||
      SITE_NAME;
    const categories = Array.isArray(post.categories)
      ? post.categories.map((cat) => cat.trim()).filter(Boolean)
      : [];
    const keywords = extractPostKeywords(post, 12);
    const detectedLang = detectContentLanguage(`${post.title} ${description}`);
    const ogLocale = detectedLang.replace('-', '_');

    return buildSeoHead({
      title: post.title,
      description,
      keywords,
      authors: [authorName],
      canonical: canonicalUrl,
      robots:
        'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
      ogType: 'article',
      ogUrl: canonicalUrl,
      ogLocale,
      image: {
        url: coverUrl,
        ...(isGeneratedOgImage ? { width: 1200, height: 630 } : {}),
        alt: post.title,
      },
      article: {
        publishedTime: post.createdAt || undefined,
        modifiedTime: postWithDates.updatedAt || post.createdAt || undefined,
        section: categories[0] || undefined,
        authors: [authorName],
        tags: categories.length > 0 ? categories : undefined,
      },
    });
  },
  component: BlogDetailPage,
});

function BlogDetailPage() {
  const { post, recentPosts, slugParam, siteUrl, initialLocale } =
    Route.useLoaderData();
  const baseUrl = siteUrl.replace(/\/+$/, '');
  const locale = normalizeSeoLocale(initialLocale);
  const homeLabel = (
    SITE_METADATA_BY_LOCALE[locale] || SITE_METADATA_BY_LOCALE.vi
  ).homeLabel;
  const canonicalSlug = post?.slug?.trim() || slugParam;
  const canonicalUrl = `${baseUrl}/blogs/${encodeURIComponent(canonicalSlug)}`;

  return (
    <>
      {post && (
        <>
          <JsonLd
            id="jsonld-blog-posting"
            data={buildBlogPostingJsonLd(post, baseUrl)}
          />
          <JsonLd
            id="jsonld-blog-breadcrumb"
            data={buildBreadcrumbJsonLd([
              { name: homeLabel, url: `${baseUrl}/` },
              { name: post.title, url: canonicalUrl },
            ])}
          />
        </>
      )}
      <BlogDetailClient
        initialPost={post}
        initialRecentPosts={recentPosts}
        slugParam={slugParam}
      />
    </>
  );
}

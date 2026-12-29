import { createFileRoute, notFound, redirect } from '@tanstack/react-router';
import { useEffect } from 'react';

import { buildSeoHead } from '@/lib/seo/head';
import {
  buildBlogPostingJsonLd,
  buildBreadcrumbJsonLd,
} from '@/lib/seo/jsonld';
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
import { POST_LOCALE_META, resolveLocalizedPost } from '@/utils/post-i18n';

import type { IPostItemDetail } from '@/types/model/posts';

export const Route = createFileRoute('/blogs/$blogId/')({
  staleTime: 60_000,
  preloadStaleTime: 60_000,
  gcTime: 10 * 60_000,
  pendingMs: 120,
  pendingMinMs: 200,
  loader: async ({ params }) => {
    let result: IBlogDetailLoaderData;
    if (typeof window === 'undefined') {
      result = await getBlogDetailDataFn({
        data: { blogId: params.blogId, omitBody: true },
      });
    } else {
      const { loadBlogDetailClient } = await import('@/lib/posts-client-cache');
      result = await loadBlogDetailClient(params.blogId, () =>
        getBlogDetailDataFn({
          data: { blogId: params.blogId, omitBody: false },
        }),
      );
    }

    if (!result.slugParam || result.status === 404) {
      throw notFound();
    }

    const canonicalSlug = result.post?.slug?.trim();
    if (canonicalSlug && canonicalSlug !== result.slugParam) {
      throw redirect({
        to: '/blogs/$blogId',
        params: { blogId: canonicalSlug },
        statusCode: 308,
        replace: true,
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
    const lang = normalizeSeoLocale(data.initialLocale);
    const localized = resolveLocalizedPost(post, lang);
    const siteUrl = (data.siteUrl || DEFAULT_SITE_URL).replace(/\/+$/, '');
    const canonicalSlug = (post.slug || data.slugParam).trim();
    const canonicalPath = `/blogs/${encodeURIComponent(canonicalSlug)}`;
    const canonicalUrl = `${siteUrl}${canonicalPath}`;

    const description =
      data.ssrSeoDescription ||
      truncateDescription(
        stripHtml(localized.description) ||
          stripHtml(localized.content) ||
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
    const keywords = data.seoKeywords ?? categories;
    const ogLocale =
      data.seoOgLocale || POST_LOCALE_META[localized.resolvedLocale].ogLocale;
    const ogAlternateLocales = localized.availableLocales
      .filter((loc) => loc !== localized.resolvedLocale)
      .map((loc) => POST_LOCALE_META[loc].ogLocale);

    return buildSeoHead({
      title: localized.title,
      description,
      keywords,
      authors: [authorName],
      canonical: canonicalUrl,
      robots:
        'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
      ogType: 'article',
      ogUrl: canonicalUrl,
      ogLocale,
      ...(ogAlternateLocales.length > 0 ? { ogAlternateLocales } : {}),
      image: {
        url: coverUrl,
        ...(isGeneratedOgImage ? { width: 1200, height: 630 } : {}),
        alt: localized.title,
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
  const loaderData = Route.useLoaderData();
  const {
    post,
    recentPosts,
    slugParam,
    siteUrl,
    initialLocale,
    ssrBodyOmitted,
    ssrSeoDescription,
    ssrWordCount,
    ssrReadingMinutes,
  } = loaderData;

  useEffect(() => {
    void import('@/lib/posts-client-cache').then(
      ({ seedBlogDetailLoaderCache }) => {
        seedBlogDetailLoaderCache(loaderData);
      },
    );
  }, [loaderData]);

  const baseUrl = siteUrl.replace(/\/+$/, '');
  const locale = normalizeSeoLocale(initialLocale);
  const localized = post ? resolveLocalizedPost(post, locale) : null;
  const homeLabel = (
    SITE_METADATA_BY_LOCALE[locale] || SITE_METADATA_BY_LOCALE.vi
  ).homeLabel;
  const canonicalSlug = post?.slug?.trim() || slugParam;
  const canonicalUrl = `${baseUrl}/blogs/${encodeURIComponent(canonicalSlug)}`;

  return (
    <>
      {post && localized && (
        <>
          <JsonLd
            id="jsonld-blog-posting"
            data={buildBlogPostingJsonLd(post, baseUrl, locale, {
              seoDescription: ssrSeoDescription,
              wordCount: ssrWordCount,
              readingMinutes: ssrReadingMinutes,
            })}
          />
          <JsonLd
            id="jsonld-blog-breadcrumb"
            data={buildBreadcrumbJsonLd([
              { name: homeLabel, url: `${baseUrl}/` },
              { name: localized.title, url: canonicalUrl },
            ])}
          />
        </>
      )}
      <BlogDetailClient
        initialPost={post}
        initialRecentPosts={recentPosts}
        slugParam={canonicalSlug}
        initialLocale={locale}
        ssrBodyOmitted={ssrBodyOmitted}
        ssrReadingMinutes={ssrReadingMinutes}
      />
    </>
  );
}

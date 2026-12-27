import { createFileRoute, notFound, redirect } from '@tanstack/react-router';

import { preloadRouteStylesheets } from '@/lib/posts-client-cache';
import { buildSeoHead } from '@/lib/seo/head';
import {
  buildBreadcrumbJsonLd,
  buildProfilePageJsonLd,
} from '@/lib/seo/jsonld';
import { extractCvKeywords } from '@/lib/seo/keywords';
import {
  DEFAULT_SITE_URL,
  normalizeSeoLocale,
  SITE_METADATA_BY_LOCALE,
  stripHtml,
  truncateDescription,
} from '@/lib/seo/site';

import PublicCvClient from '@/components/pages/PublicCvClient';
import { JsonLd } from '@/components/seo/JsonLd';

import { type IPublicCvLoaderData, getPublicCvDataFn } from '@/server/loaders';
import cvCss from '@/styles/cv.css?url';
import routesExtraCss from '@/styles/routes-extra.css?url';
import tokensPresetsCss from '@/styles/tokens-presets.css?url';

export const Route = createFileRoute('/$username/')({
  staleTime: 60_000,
  preloadStaleTime: 60_000,
  gcTime: 10 * 60_000,
  loader: async ({ params }) => {
    const resultPromise = getPublicCvDataFn({
      data: { username: params.username },
    });
    const result =
      typeof window === 'undefined'
        ? await resultPromise
        : (
            await Promise.all([
              resultPromise,
              preloadRouteStylesheets([
                routesExtraCss,
                tokensPresetsCss,
                cvCss,
              ]),
            ])
          )[0];

    if (
      result.isReserved ||
      !result.username ||
      result.status === 404 ||
      result.data?.cv?.isPublished === false
    ) {
      throw notFound();
    }

    const canonicalUsername = result.data?.user?.username?.trim();
    if (canonicalUsername && canonicalUsername !== result.username) {
      throw redirect({
        to: '/$username',
        params: { username: canonicalUsername },
        statusCode: 308,
      });
    }

    return result;
  },
  head: ({ loaderData }) => {
    const data = loaderData as IPublicCvLoaderData | undefined;
    if (
      !data ||
      data.isReserved ||
      data.status === 404 ||
      !data.data ||
      data.data.cv?.isPublished === false
    ) {
      return buildSeoHead({
        title: 'Profile Not Found',
        noIndex: true,
        extraLinks: [
          { rel: 'stylesheet', href: routesExtraCss },
          { rel: 'stylesheet', href: tokensPresetsCss },
          { rel: 'stylesheet', href: cvCss },
        ],
      });
    }

    const cvData = data.data;
    const siteUrl = (data.siteUrl || DEFAULT_SITE_URL).replace(/\/+$/, '');
    const locale = normalizeSeoLocale(data.initialLocale);
    const localeMeta =
      SITE_METADATA_BY_LOCALE[locale] || SITE_METADATA_BY_LOCALE.vi;
    const canonicalUsername = cvData.user.username.trim();
    const displayName =
      cvData.cv.fullName?.trim() ||
      cvData.user.fullName?.trim() ||
      canonicalUsername;
    const canonicalPath = `/${encodeURIComponent(canonicalUsername)}`;
    const canonicalUrl = `${siteUrl}${canonicalPath}`;
    const title = `${displayName} (@${canonicalUsername}) - CV & Portfolio`;
    const summaryParts = [
      cvData.cv.headline?.trim(),
      stripHtml(cvData.cv.tagline),
      stripHtml(cvData.cv.bio),
    ].filter(Boolean);
    const fallbackBio =
      locale === 'vi'
        ? `Hồ sơ kỹ sư phần mềm, CV và portfolio tương tác của ${displayName} trên Code & Cafe.`
        : locale === 'ja'
          ? `${displayName} の開発者CV・ポートフォリオ (Code & Cafe)。`
          : `${displayName}'s interactive developer CV and portfolio on Code & Cafe.`;
    const description = truncateDescription(
      summaryParts.join(' - ') || fallbackBio,
      165,
    );
    const keywords = extractCvKeywords(cvData);

    return buildSeoHead({
      title,
      description,
      keywords,
      authors: [displayName],
      canonical: canonicalUrl,
      robots:
        'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
      ogType: 'profile',
      ogUrl: canonicalUrl,
      ogLocale: localeMeta.ogLocale,
      image: {
        url: `${canonicalUrl}/opengraph-image`,
        width: 1200,
        height: 630,
        alt: title,
      },
      profile: {
        username: canonicalUsername,
      },
      extraLinks: [
        { rel: 'stylesheet', href: routesExtraCss },
        { rel: 'stylesheet', href: tokensPresetsCss },
        { rel: 'stylesheet', href: cvCss },
      ],
    });
  },
  component: PublicCvPage,
});

function PublicCvPage() {
  const { data, username, siteUrl, initialLocale } = Route.useLoaderData();
  const baseUrl = siteUrl.replace(/\/+$/, '');
  const locale = normalizeSeoLocale(initialLocale);
  const homeLabel = (
    SITE_METADATA_BY_LOCALE[locale] || SITE_METADATA_BY_LOCALE.vi
  ).homeLabel;
  const canonicalUsername = data?.user?.username?.trim() || username;
  const displayName = data
    ? data.cv.fullName?.trim() ||
      data.user.fullName?.trim() ||
      canonicalUsername
    : canonicalUsername;
  const canonicalUrl = `${baseUrl}/${encodeURIComponent(canonicalUsername)}`;

  return (
    <>
      {data && (
        <>
          <JsonLd
            id="jsonld-profile-page"
            data={buildProfilePageJsonLd(data, baseUrl)}
          />
          <JsonLd
            id="jsonld-profile-breadcrumb"
            data={buildBreadcrumbJsonLd([
              { name: homeLabel, url: `${baseUrl}/` },
              {
                name: `${displayName} (@${canonicalUsername})`,
                url: canonicalUrl,
              },
            ])}
          />
        </>
      )}
      <PublicCvClient username={canonicalUsername} initialData={data} />
    </>
  );
}

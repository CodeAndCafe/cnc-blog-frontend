import { createFileRoute, notFound, redirect } from '@tanstack/react-router';

import { buildSeoHead } from '@/lib/seo/head';
import {
  buildBreadcrumbJsonLd,
  buildProfilePageJsonLd,
} from '@/lib/seo/jsonld';
import {
  DEFAULT_SITE_URL,
  stripHtml,
  truncateDescription,
} from '@/lib/seo/site';

import PublicCvClient from '@/components/pages/PublicCvClient';
import { JsonLd } from '@/components/seo/JsonLd';

import { type IPublicCvLoaderData, getPublicCvDataFn } from '@/server/loaders';
import cvCss from '@/styles/cv.scss?url';

export const Route = createFileRoute('/$username/')({
  loader: async ({ params }) => {
    const result = await getPublicCvDataFn({
      data: { username: params.username },
    });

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
        extraLinks: [{ rel: 'stylesheet', href: cvCss }],
      });
    }

    const cvData = data.data;
    const siteUrl = (data.siteUrl || DEFAULT_SITE_URL).replace(/\/+$/, '');
    const canonicalUsername = cvData.user.username.trim();
    const displayName =
      cvData.cv.fullName?.trim() ||
      cvData.user.fullName?.trim() ||
      canonicalUsername;
    const canonicalPath = `/${encodeURIComponent(canonicalUsername)}`;
    const canonicalUrl = `${siteUrl}${canonicalPath}`;
    const title = `${displayName} (@${canonicalUsername}) — CV & Portfolio`;
    const summaryParts = [
      cvData.cv.headline?.trim(),
      stripHtml(cvData.cv.tagline),
      stripHtml(cvData.cv.bio),
    ].filter(Boolean);
    const description = truncateDescription(
      summaryParts.join(' — ') ||
        `${displayName}'s interactive developer CV and portfolio on Code & Cafe.`,
      160,
    );

    return buildSeoHead({
      title,
      description,
      canonical: canonicalUrl,
      robots:
        'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
      ogType: 'profile',
      ogUrl: canonicalUrl,
      image: {
        url: `${canonicalUrl}/opengraph-image`,
        width: 1200,
        height: 630,
        alt: title,
      },
      profile: {
        username: canonicalUsername,
      },
      extraLinks: [{ rel: 'stylesheet', href: cvCss }],
    });
  },
  component: PublicCvPage,
});

function PublicCvPage() {
  const { data, username, siteUrl } = Route.useLoaderData();
  const baseUrl = siteUrl.replace(/\/+$/, '');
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
              { name: 'Home', url: `${baseUrl}/` },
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

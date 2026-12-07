import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';

import {
  buildBreadcrumbJsonLd,
  buildProfilePageJsonLd,
} from '@/lib/seo/jsonld';
import { fetchPublicCvServer } from '@/lib/seo/server-fetch';
import {
  getSiteUrl,
  isReservedUsername,
  SITE_NAME,
  stripHtml,
  toAbsoluteUrl,
  truncateDescription,
} from '@/lib/seo/site';

import { JsonLd } from '@/components/seo/JsonLd';

import PublicCvClient from './PublicCvClient';

export const dynamic = 'force-dynamic';

interface PublicCvPageProps {
  params: {
    username: string;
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
}: PublicCvPageProps): Promise<Metadata> {
  const decodedUsername = decodeRouteParam(params.username);
  if (!decodedUsername || isReservedUsername(decodedUsername)) {
    return {
      title: 'Profile Not Found',
      robots: { index: false, follow: false },
    };
  }

  const { status, data } = await fetchPublicCvServer(decodedUsername);
  if (status === 404 || !data || data.cv?.isPublished === false) {
    return {
      title: 'Profile Not Found',
      robots: { index: false, follow: false },
    };
  }

  const canonicalUsername = data.user.username.trim();
  const displayName =
    data.cv.fullName?.trim() || data.user.fullName?.trim() || canonicalUsername;
  const canonicalPath = `/${encodeURIComponent(canonicalUsername)}`;
  const canonicalUrl = toAbsoluteUrl(canonicalPath);
  const title = `${displayName} (@${canonicalUsername}) — CV & Portfolio`;
  const summaryParts = [
    data.cv.headline?.trim(),
    stripHtml(data.cv.tagline),
    stripHtml(data.cv.bio),
  ].filter(Boolean);
  const description = truncateDescription(
    summaryParts.join(' — ') ||
      `${displayName}'s interactive developer CV and portfolio on ${SITE_NAME}.`,
    160,
  );

  return {
    title,
    description,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: 'profile',
      username: canonicalUsername,
      url: canonicalUrl,
      siteName: SITE_NAME,
      title,
      description,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

export default async function PublicCvPage({ params }: PublicCvPageProps) {
  const decodedUsername = decodeRouteParam(params.username);
  if (!decodedUsername || isReservedUsername(decodedUsername)) {
    notFound();
  }

  const { status, data } = await fetchPublicCvServer(decodedUsername);
  if (status === 404 || data?.cv?.isPublished === false) {
    notFound();
  }

  const canonicalUsername = data?.user?.username?.trim();
  if (canonicalUsername && canonicalUsername !== decodedUsername) {
    permanentRedirect(`/${encodeURIComponent(canonicalUsername)}`);
  }

  const siteUrl = getSiteUrl();
  const displayName = data
    ? data.cv.fullName?.trim() ||
      data.user.fullName?.trim() ||
      data.user.username.trim()
    : decodedUsername;
  const canonicalPath = `/${encodeURIComponent(canonicalUsername || decodedUsername)}`;

  return (
    <>
      {data && (
        <>
          <JsonLd
            id="jsonld-profile-page"
            data={buildProfilePageJsonLd(data, siteUrl)}
          />
          <JsonLd
            id="jsonld-profile-breadcrumb"
            data={buildBreadcrumbJsonLd([
              { name: 'Home', url: toAbsoluteUrl('/') },
              {
                name: `${displayName} (@${canonicalUsername || decodedUsername})`,
                url: toAbsoluteUrl(canonicalPath),
              },
            ])}
          />
        </>
      )}
      <PublicCvClient
        username={canonicalUsername || decodedUsername}
        initialData={data}
      />
    </>
  );
}

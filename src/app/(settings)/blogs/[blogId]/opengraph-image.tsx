import { ImageResponse } from 'next/og';

import { fetchPostBySlugServer } from '@/lib/seo/server-fetch';
import {
  SITE_NAME,
  SITE_TAGLINE,
  stripHtml,
  truncateDescription,
} from '@/lib/seo/site';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';
export const alt = 'Code & Cafe — Technical Article';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

const BRACKET_LEFT_PATH = 'M 17.5 18 L 5.5 32 L 17.5 46';
const BRACKET_RIGHT_PATH = 'M 46.5 18 L 58.5 32 L 46.5 46';

const BEAN_LEFT_PATH =
  'M 36.7 14.37 C 30.92 13.65 26.45 20.47 23.49 29.07 C 20.53 37.67 19.85 45.79 24.85 48.79 C 24.73 42.51 26.72 36.74 30.77 31.58 C 34.82 26.41 36.81 20.65 36.7 14.37 Z';

const BEAN_RIGHT_PATH =
  'M 39.15 15.21 C 44.15 18.21 43.47 26.33 40.51 34.93 C 37.55 43.53 33.08 50.35 27.3 49.63 C 27.19 43.35 29.18 37.59 33.23 32.42 C 37.28 27.26 39.27 21.49 39.15 15.21 Z';

function decodeRouteParam(raw: string): string {
  try {
    return decodeURIComponent(raw || '').trim();
  } catch {
    return (raw || '').trim();
  }
}

export default async function BlogOpenGraphImage({
  params,
}: {
  params: { blogId: string };
}) {
  const decodedSlug = decodeRouteParam(params.blogId);
  const { data: post } = await fetchPostBySlugServer(decodedSlug);

  const title = truncateDescription(
    post?.title?.trim() || `${SITE_NAME} — ${SITE_TAGLINE}`,
    96,
  );
  const excerpt = truncateDescription(
    stripHtml(post?.description) || stripHtml(post?.content) || SITE_TAGLINE,
    145,
  );
  const categories = Array.isArray(post?.categories)
    ? post.categories
        .map((c) => c.trim())
        .filter(Boolean)
        .slice(0, 3)
    : [];
  const authorName =
    post?.authorProfile?.fullName?.trim() ||
    post?.authorProfile?.username?.trim() ||
    post?.author?.trim() ||
    SITE_NAME;
  const authorUsername = post?.authorProfile?.username?.trim() || '';

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        background:
          'linear-gradient(135deg, #090d1f 0%, #0e1429 55%, #12182d 100%)',
        color: '#f5f5f7',
        fontFamily: 'sans-serif',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: -130,
          top: -120,
          width: 580,
          height: 580,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(105,65,198,0.34) 0%, rgba(105,65,198,0) 70%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          right: -110,
          bottom: -150,
          width: 560,
          height: 560,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(245,158,11,0.22) 0%, rgba(245,158,11,0) 70%)',
        }}
      />

      <div
        style={{
          width: 1092,
          height: 522,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          borderRadius: 28,
          border: '1px solid rgba(245,245,247,0.12)',
          background: 'rgba(18,24,45,0.68)',
          padding: '44px 52px',
        }}
      >
        {/* Top Brand & Categories Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="46"
              height="46"
              viewBox="0 0 64 64"
              fill="none"
            >
              <path
                d={BRACKET_LEFT_PATH}
                stroke="#e2e8f0"
                strokeWidth="5.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={BRACKET_RIGHT_PATH}
                stroke="#cbd5e1"
                strokeWidth="5.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d={BEAN_LEFT_PATH} fill="#f6be7a" />
              <path d={BEAN_RIGHT_PATH} fill="#d98334" />
            </svg>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                fontSize: 28,
                fontWeight: 800,
                letterSpacing: '-0.02em',
              }}
            >
              <span>Code</span>
              <span style={{ color: '#f6be7a', marginLeft: 8, marginRight: 8 }}>
                &amp;
              </span>
              <span>Cafe</span>
            </div>
          </div>

          {categories.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {categories.map((cat, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '8px 18px',
                    borderRadius: 999,
                    border: '1px solid rgba(158,119,237,0.38)',
                    background: 'rgba(105,65,198,0.22)',
                    color: '#e9d5ff',
                    fontSize: 18,
                    fontWeight: 600,
                  }}
                >
                  {cat}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Center Title & Excerpt */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
            marginTop: 12,
            marginBottom: 12,
          }}
        >
          <div
            style={{
              fontSize: title.length > 56 ? 46 : 56,
              fontWeight: 800,
              lineHeight: 1.15,
              letterSpacing: '-0.03em',
              color: '#ffffff',
            }}
          >
            {title}
          </div>
          {excerpt && (
            <div
              style={{
                fontSize: 24,
                fontWeight: 400,
                lineHeight: 1.45,
                color: '#c0c5d0',
              }}
            >
              {excerpt}
            </div>
          )}
        </div>

        {/* Footer: Author & Domain */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            borderTop: '1px solid rgba(245,245,247,0.12)',
            paddingTop: 22,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'rgba(158,119,237,0.24)',
                border: '1px solid rgba(158,119,237,0.45)',
                color: '#e9d5ff',
                fontSize: 18,
                fontWeight: 700,
              }}
            >
              {(authorName || 'C').slice(0, 1).toUpperCase()}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: 20, fontWeight: 700, color: '#f5f5f7' }}>
                {authorName}
              </span>
              {authorUsername && (
                <span style={{ fontSize: 16, color: '#a1a1aa' }}>
                  @{authorUsername}
                </span>
              )}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '8px 20px',
              borderRadius: 999,
              border: '1px solid rgba(251,191,36,0.35)',
              background: 'rgba(245,158,11,0.12)',
              color: '#fde68a',
              fontSize: 18,
              fontWeight: 600,
            }}
          >
            <span>codeandcafe.com</span>
          </div>
        </div>
      </div>
    </div>,
    {
      ...size,
    },
  );
}

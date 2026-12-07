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

const CUP_COMPOUND_PATH =
  'M 11.7 25.8 L 41.3 25.8 Q 44.5 25.8 44.5 29 L 44.5 36 C 44.5 47.2 37.3 53.8 26.5 53.8 C 15.7 53.8 8.5 47.2 8.5 36 L 8.5 29 Q 8.5 25.8 11.7 25.8 Z M 14.74 38.6 L 19.74 33.8 A 1.38 1.38 0 0 1 21.66 35.8 L 17.69 39.6 L 21.66 43.4 A 1.38 1.38 0 0 1 19.74 45.4 L 14.74 40.6 A 1.38 1.38 0 0 1 14.74 38.6 Z M 30.04 33.97 L 25.44 46.17 A 1.32 1.32 0 0 1 22.96 45.23 L 27.56 33.03 A 1.32 1.32 0 0 1 30.04 33.97 Z M 38.26 40.6 L 33.26 45.4 A 1.38 1.38 0 0 1 31.34 43.4 L 35.31 39.6 L 31.34 35.8 A 1.38 1.38 0 0 1 33.26 33.8 L 38.26 38.6 A 1.38 1.38 0 0 1 38.26 40.6 Z';

const HANDLE_PATH =
  'M 43.3 29 L 47.7 29 C 52.3 29 55.5 32.1 55.5 36.6 C 55.5 41.1 52.3 44.2 47.5 44.2 L 40.7 44.2 L 42.1 40.3 L 47.3 40.3 C 49.8 40.3 51.5 38.8 51.5 36.6 C 51.5 34.4 49.8 32.9 47.3 32.9 L 43.3 32.9 Z';

const BEAN_LEFT_PATH =
  'M 23.21 5.21 C 20.93 6.1 20.29 9.52 21.68 12.95 C 23.06 16.38 25.9 18.4 28.16 17.45 C 27.92 13.17 22.85 9.73 23.21 5.21 Z';

const BEAN_RIGHT_PATH =
  'M 29.79 16.79 C 32.07 15.9 32.71 12.48 31.32 9.05 C 29.94 5.62 27.1 3.6 24.84 4.55 C 25.08 8.83 30.15 12.27 29.79 16.79 Z';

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
                d="M 16.3 22.8 C 14 19.7 18.3 17.1 16.1 13.6"
                fill="none"
                stroke="#fbbf24"
                strokeWidth="2.9"
                strokeLinecap="round"
              />
              <path
                d="M 36.7 22.8 C 34.4 19.7 38.7 17.1 36.5 13.6"
                fill="none"
                stroke="#fbbf24"
                strokeWidth="2.9"
                strokeLinecap="round"
              />
              <path d={BEAN_LEFT_PATH} fill="#f59e0b" />
              <path d={BEAN_RIGHT_PATH} fill="#fbbf24" />
              <path d={HANDLE_PATH} fill="#9e77ed" />
              <path d={CUP_COMPOUND_PATH} fill="#9e77ed" fillRule="evenodd" />
              <rect
                x="12.5"
                y="56.6"
                width="28"
                height="3.4"
                rx="1.7"
                fill="#818cf8"
              />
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
              <span style={{ color: '#fbbf24', marginLeft: 8, marginRight: 8 }}>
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

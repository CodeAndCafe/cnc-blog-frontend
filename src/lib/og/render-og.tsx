import latin400Asset from '@fontsource/inter/files/inter-latin-400-normal.woff2?inline';
import latin700Asset from '@fontsource/inter/files/inter-latin-700-normal.woff2?inline';
import vi400Asset from '@fontsource/inter/files/inter-vietnamese-400-normal.woff2?inline';
import vi700Asset from '@fontsource/inter/files/inter-vietnamese-700-normal.woff2?inline';
import { initWasm, Resvg } from '@resvg/resvg-wasm';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import type { ReactNode } from 'react';
import satori, { type Font } from 'satori';

import {
  fetchPostBySlugServer,
  fetchPublicCvServer,
} from '@/lib/seo/server-fetch';
import {
  SITE_NAME,
  SITE_TAGLINE,
  stripHtml,
  truncateDescription,
} from '@/lib/seo/site';

import type {
  ICvEnvelopeResponse,
  ISkillsData,
  ITechStackData,
} from '@/types/model/cv';

export const OG_IMAGE_SIZE = {
  width: 1200,
  height: 630,
};

const BRACKET_LEFT_PATH = 'M 17.5 18 L 5.5 32 L 17.5 46';
const BRACKET_RIGHT_PATH = 'M 46.5 18 L 58.5 32 L 46.5 46';

const BEAN_LEFT_PATH =
  'M 36.7 14.37 C 30.92 13.65 26.45 20.47 23.49 29.07 C 20.53 37.67 19.85 45.79 24.85 48.79 C 24.73 42.51 26.72 36.74 30.77 31.58 C 34.82 26.41 36.81 20.65 36.7 14.37 Z';

const BEAN_RIGHT_PATH =
  'M 39.15 15.21 C 44.15 18.21 43.47 26.33 40.51 34.93 C 37.55 43.53 33.08 50.35 27.3 49.63 C 27.19 43.35 29.18 37.59 33.23 32.42 C 37.28 27.26 39.27 21.49 39.15 15.21 Z';

const OG_HEADERS = {
  'Content-Type': 'image/png',
  'Cache-Control':
    'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400',
};

const RESVG_WASM_INIT_KEY = Symbol.for('cnc.resvg.wasm.init');

let ogFontsPromise: Promise<Font[]> | null = null;

async function ensureResvgWasm(wasmBytes: Buffer): Promise<void> {
  const globalObj = globalThis as Record<symbol, Promise<void> | undefined>;
  if (!globalObj[RESVG_WASM_INIT_KEY]) {
    globalObj[RESVG_WASM_INIT_KEY] = initWasm(wasmBytes).catch((err) => {
      delete globalObj[RESVG_WASM_INIT_KEY];
      throw err;
    });
  }
  await globalObj[RESVG_WASM_INIT_KEY];
}

async function loadOgAssetBytes(
  inlinedOrUrl: string,
  moduleFallback: string,
): Promise<Buffer> {
  if (inlinedOrUrl.startsWith('data:')) {
    const commaIndex = inlinedOrUrl.indexOf(',');
    if (commaIndex !== -1) {
      const meta = inlinedOrUrl.slice(0, commaIndex);
      const payload = inlinedOrUrl.slice(commaIndex + 1);
      return meta.includes(';base64')
        ? Buffer.from(payload, 'base64')
        : Buffer.from(decodeURIComponent(payload), 'utf8');
    }
  }

  const require = createRequire(import.meta.url);
  const resolvedPath = require.resolve(moduleFallback);
  return readFile(resolvedPath);
}

async function getOgFonts(): Promise<Font[]> {
  if (!ogFontsPromise) {
    const loaderPromise: Promise<Font[]> = (async () => {
      const require = createRequire(import.meta.url);
      const wasmPath = require.resolve('@resvg/resvg-wasm/index_bg.wasm');
      const [wasmBytes, latin400, latin700, vi400, vi700] = await Promise.all([
        readFile(wasmPath),
        loadOgAssetBytes(
          latin400Asset,
          '@fontsource/inter/files/inter-latin-400-normal.woff2',
        ),
        loadOgAssetBytes(
          latin700Asset,
          '@fontsource/inter/files/inter-latin-700-normal.woff2',
        ),
        loadOgAssetBytes(
          vi400Asset,
          '@fontsource/inter/files/inter-vietnamese-400-normal.woff2',
        ),
        loadOgAssetBytes(
          vi700Asset,
          '@fontsource/inter/files/inter-vietnamese-700-normal.woff2',
        ),
      ]);

      await ensureResvgWasm(wasmBytes);

      const fonts: Font[] = [
        { name: 'Inter', data: latin400, weight: 400, style: 'normal' },
        { name: 'Inter', data: vi400, weight: 400, style: 'normal' },
        { name: 'Inter', data: latin700, weight: 700, style: 'normal' },
        { name: 'Inter', data: vi700, weight: 700, style: 'normal' },
      ];
      return fonts;
    })().catch((err) => {
      ogFontsPromise = null;
      throw err;
    });

    ogFontsPromise = loaderPromise;
  }

  return ogFontsPromise;
}

async function renderOgPngResponse(element: ReactNode): Promise<Response> {
  const fonts = await getOgFonts();
  const svg = await satori(element, {
    width: OG_IMAGE_SIZE.width,
    height: OG_IMAGE_SIZE.height,
    fonts,
  });

  const resvg = new Resvg(svg, {
    fitTo: {
      mode: 'width',
      value: OG_IMAGE_SIZE.width,
    },
  });
  const rendered = resvg.render();
  try {
    const png = rendered.asPng();
    return new Response(Buffer.from(png), {
      status: 200,
      headers: OG_HEADERS,
    });
  } finally {
    rendered.free();
    resvg.free();
  }
}

function decodeRouteParam(raw: string): string {
  try {
    return decodeURIComponent(raw || '').trim();
  } catch {
    return (raw || '').trim();
  }
}

function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'CV';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

function extractTopSkills(cvData: ICvEnvelopeResponse | null): string[] {
  if (!cvData?.cv?.blocks || !Array.isArray(cvData.cv.blocks)) {
    return [];
  }

  const skills = new Set<string>();
  for (const block of cvData.cv.blocks) {
    if (!block?.visible || !block.data) continue;

    if (block.type === 'tech_stack') {
      const data = block.data as Partial<ITechStackData>;
      for (const group of data.groups || []) {
        for (const item of group?.items || []) {
          const name = typeof item?.name === 'string' ? item.name.trim() : '';
          if (name) skills.add(name);
          if (skills.size >= 6) return Array.from(skills);
        }
      }
    } else if (block.type === 'skills') {
      const data = block.data as Partial<ISkillsData>;
      for (const group of data.groups || []) {
        for (const item of group?.items || []) {
          const name = typeof item?.name === 'string' ? item.name.trim() : '';
          if (name) skills.add(name);
          if (skills.size >= 6) return Array.from(skills);
        }
      }
    }
  }

  return Array.from(skills).slice(0, 6);
}

export async function renderDefaultOgImage(): Promise<Response> {
  return renderOgPngResponse(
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
        fontFamily: 'Inter, sans-serif',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: -120,
          top: -110,
          width: 640,
          height: 640,
          borderRadius: 9999,
          background:
            'radial-gradient(circle, rgba(105,65,198,0.34) 0%, rgba(105,65,198,0) 70%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          right: -100,
          bottom: -140,
          width: 620,
          height: 620,
          borderRadius: 9999,
          background:
            'radial-gradient(circle, rgba(245,158,11,0.24) 0%, rgba(245,158,11,0) 70%)',
        }}
      />
      <div
        style={{
          width: 1080,
          height: 510,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 28,
          border: '1px solid rgba(245,245,247,0.12)',
          background: 'rgba(18,24,45,0.56)',
          padding: '44px 56px',
        }}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="148"
          height="148"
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
            marginTop: 22,
            fontSize: 70,
            fontWeight: 700,
            letterSpacing: '-0.03em',
            lineHeight: 1.08,
          }}
        >
          <span>Code</span>
          <span style={{ color: '#d9823b', marginLeft: 18, marginRight: 18 }}>
            &amp;
          </span>
          <span>Cafe</span>
        </div>

        <div
          style={{
            display: 'flex',
            marginTop: 18,
            fontSize: 29,
            fontWeight: 400,
            color: '#c0c5d0',
            letterSpacing: '-0.01em',
          }}
        >
          Brewing Ideas. Building Futures.
        </div>

        <div
          style={{
            marginTop: 32,
            display: 'flex',
            alignItems: 'center',
            padding: '10px 24px',
            borderRadius: 999,
            border: '1px solid rgba(158,119,237,0.36)',
            background: 'rgba(105,65,198,0.18)',
            color: '#d6bbfb',
            fontSize: 20,
            fontWeight: 700,
          }}
        >
          <div
            style={{
              width: 8,
              height: 8,
              borderRadius: 9999,
              background: '#fbbf24',
              marginRight: 10,
            }}
          />
          <span>codeandcafe.com</span>
        </div>
      </div>
    </div>,
  );
}

export async function renderBlogOgImage(blogId: string): Promise<Response> {
  const decodedSlug = decodeRouteParam(blogId);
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

  return renderOgPngResponse(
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
        fontFamily: 'Inter, sans-serif',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: -130,
          top: -120,
          width: 580,
          height: 580,
          borderRadius: 9999,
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
          borderRadius: 9999,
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
                fontWeight: 700,
                letterSpacing: '-0.02em',
              }}
            >
              <span>Code</span>
              <span style={{ color: '#d9823b', marginLeft: 8, marginRight: 8 }}>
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
                    fontWeight: 700,
                  }}
                >
                  {cat}
                </div>
              ))}
            </div>
          )}
        </div>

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
              display: 'flex',
              fontSize: title.length > 56 ? 46 : 56,
              fontWeight: 700,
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
                display: 'flex',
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
                borderRadius: 9999,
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
              fontWeight: 700,
            }}
          >
            <span>codeandcafe.com</span>
          </div>
        </div>
      </div>
    </div>,
  );
}

export async function renderCvOgImage(username: string): Promise<Response> {
  const decodedUsername = decodeRouteParam(username);
  const { data } = await fetchPublicCvServer(decodedUsername);

  const canonicalUsername = data?.user?.username?.trim() || decodedUsername;
  const displayName = truncateDescription(
    data?.cv?.fullName?.trim() ||
      data?.user?.fullName?.trim() ||
      canonicalUsername ||
      SITE_NAME,
    46,
  );
  const headline = truncateDescription(
    data?.cv?.headline?.trim() ||
      stripHtml(data?.cv?.tagline) ||
      stripHtml(data?.cv?.bio) ||
      SITE_TAGLINE,
    110,
  );
  const availability = data?.cv?.availability?.trim() || '';
  const skills = extractTopSkills(data);
  const initials = getInitials(displayName);

  return renderOgPngResponse(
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
        fontFamily: 'Inter, sans-serif',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: -130,
          top: -120,
          width: 600,
          height: 600,
          borderRadius: 9999,
          background:
            'radial-gradient(circle, rgba(105,65,198,0.34) 0%, rgba(105,65,198,0) 70%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          right: -110,
          bottom: -140,
          width: 580,
          height: 580,
          borderRadius: 9999,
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
              width="44"
              height="44"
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
                fontSize: 26,
                fontWeight: 700,
                letterSpacing: '-0.02em',
              }}
            >
              <span>Code</span>
              <span style={{ color: '#d9823b', marginLeft: 8, marginRight: 8 }}>
                &amp;
              </span>
              <span>Cafe</span>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '8px 20px',
              borderRadius: 999,
              border: '1px solid rgba(158,119,237,0.4)',
              background: 'rgba(105,65,198,0.2)',
              color: '#d6bbfb',
              fontSize: 18,
              fontWeight: 700,
            }}
          >
            <span>Developer CV &amp; Portfolio</span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 32 }}>
          <div
            style={{
              width: 118,
              height: 118,
              borderRadius: 9999,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background:
                'linear-gradient(135deg, rgba(158,119,237,0.34), rgba(245,158,11,0.24))',
              border: '2px solid rgba(158,119,237,0.55)',
              color: '#ffffff',
              fontSize: 42,
              fontWeight: 700,
              letterSpacing: '-0.02em',
              flexShrink: 0,
            }}
          >
            {initials}
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              flex: 1,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <span
                style={{
                  fontSize: 22,
                  fontWeight: 700,
                  color: '#fbbf24',
                }}
              >
                @{canonicalUsername}
              </span>
              {availability && (
                <span
                  style={{
                    padding: '4px 14px',
                    borderRadius: 999,
                    border: '1px solid rgba(52,211,153,0.4)',
                    background: 'rgba(16,185,129,0.14)',
                    color: '#6ee7b7',
                    fontSize: 16,
                    fontWeight: 700,
                  }}
                >
                  {truncateDescription(availability, 34)}
                </span>
              )}
            </div>

            <div
              style={{
                display: 'flex',
                fontSize: 56,
                fontWeight: 700,
                lineHeight: 1.08,
                letterSpacing: '-0.035em',
                color: '#ffffff',
              }}
            >
              {displayName}
            </div>

            <div
              style={{
                display: 'flex',
                fontSize: 25,
                fontWeight: 400,
                lineHeight: 1.38,
                color: '#c0c5d0',
              }}
            >
              {headline}
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 20,
            borderTop: '1px solid rgba(245,245,247,0.12)',
            paddingTop: 22,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              flex: 1,
            }}
          >
            {skills.length > 0 ? (
              skills.map((skill, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '7px 16px',
                    borderRadius: 999,
                    border: '1px solid rgba(245,245,247,0.16)',
                    background: 'rgba(255,255,255,0.06)',
                    color: '#e4e4e7',
                    fontSize: 17,
                    fontWeight: 700,
                  }}
                >
                  {skill}
                </div>
              ))
            ) : (
              <span style={{ fontSize: 18, color: '#a1a1aa' }}>
                {SITE_TAGLINE}
              </span>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '8px 20px',
              borderRadius: 999,
              border: '1px solid rgba(251,191,36,0.35)',
              background: 'rgba(245,158,11,0.12)',
              color: '#fde68a',
              fontSize: 18,
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            <span>codeandcafe.com/{canonicalUsername}</span>
          </div>
        </div>
      </div>
    </div>,
  );
}

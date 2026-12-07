import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = 'Code & Cafe — Brewing Ideas. Building Futures.';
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

export default function OpenGraphImage() {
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
          <defs>
            <linearGradient id="og-code" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#9e77ed" />
              <stop offset="100%" stopColor="#818cf8" />
            </linearGradient>
            <linearGradient id="og-cafe" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#fbbf24" />
            </linearGradient>
          </defs>
          <path
            d="M 16.3 22.8 C 14 19.7 18.3 17.1 16.1 13.6"
            fill="none"
            stroke="url(#og-cafe)"
            strokeWidth="2.7"
            strokeLinecap="round"
          />
          <path
            d="M 36.7 22.8 C 34.4 19.7 38.7 17.1 36.5 13.6"
            fill="none"
            stroke="url(#og-cafe)"
            strokeWidth="2.7"
            strokeLinecap="round"
          />
          <path d={BEAN_LEFT_PATH} fill="url(#og-cafe)" />
          <path d={BEAN_RIGHT_PATH} fill="url(#og-cafe)" />
          <path d={HANDLE_PATH} fill="url(#og-code)" />
          <path d={CUP_COMPOUND_PATH} fill="url(#og-code)" fillRule="evenodd" />
          <rect
            x="12.5"
            y="56.6"
            width="28"
            height="3.4"
            rx="1.7"
            fill="url(#og-code)"
          />
        </svg>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            marginTop: 22,
            fontSize: 70,
            fontWeight: 800,
            letterSpacing: '-0.03em',
            lineHeight: 1.08,
          }}
        >
          <span>Code</span>
          <span style={{ color: '#fbbf24', marginLeft: 18, marginRight: 18 }}>
            &amp;
          </span>
          <span>Cafe</span>
        </div>

        <div
          style={{
            marginTop: 18,
            fontSize: 29,
            fontWeight: 500,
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
            fontWeight: 600,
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
    {
      ...size,
    },
  );
}

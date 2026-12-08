import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = 'Code & Cafe — Brewing Ideas. Building Futures.';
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
            fontWeight: 800,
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

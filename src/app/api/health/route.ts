import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const runtimeEnv = process.env;
  const apiUrl = (
    runtimeEnv['NEXT_PUBLIC_API_URL'] ||
    runtimeEnv['API_URL'] ||
    ''
  ).trim();
  const appUrl = (
    runtimeEnv['NEXT_PUBLIC_APP_URL'] ||
    runtimeEnv['APP_URL'] ||
    ''
  ).trim();

  if (runtimeEnv['NODE_ENV'] === 'production') {
    const missing: string[] = [];
    if (!apiUrl) missing.push('NEXT_PUBLIC_API_URL');
    if (!appUrl) missing.push('NEXT_PUBLIC_APP_URL');

    if (missing.length > 0) {
      return NextResponse.json(
        {
          status: 'unhealthy',
          error: `Missing required runtime environment variables: ${missing.join(', ')}`,
        },
        {
          status: 503,
          headers: { 'Cache-Control': 'no-store' },
        },
      );
    }
  }

  return NextResponse.json(
    { status: 'ok' },
    {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    },
  );
}

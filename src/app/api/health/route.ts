import { NextResponse } from 'next/server';

import { getServerRuntimeConfig } from '@/lib/runtime-config';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { apiUrl, appUrl } = getServerRuntimeConfig();
  const nodeEnv = Reflect.get(globalThis.process?.env ?? {}, 'NODE_ENV');

  if (nodeEnv === 'production') {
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
          headers: {
            'Cache-Control': 'no-store',
            'X-Robots-Tag': 'noindex, nofollow',
          },
        },
      );
    }
  }

  return NextResponse.json(
    { status: 'ok' },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    },
  );
}

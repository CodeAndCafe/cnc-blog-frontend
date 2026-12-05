import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const stripTrailingSlashes = (value?: string): string =>
  (value || '').trim().replace(/\/+$/, '');

export async function GET() {
  const runtimeEnv = process.env;
  const payload = {
    apiUrl: stripTrailingSlashes(
      runtimeEnv['NEXT_PUBLIC_API_URL'] || runtimeEnv['API_URL'],
    ),
    appUrl: stripTrailingSlashes(
      runtimeEnv['NEXT_PUBLIC_APP_URL'] || runtimeEnv['APP_URL'],
    ),
    ssoAccountUrl: (
      runtimeEnv['NEXT_PUBLIC_SSO_ACCOUNT_URL'] ||
      runtimeEnv['SSO_ACCOUNT_URL'] ||
      ''
    ).trim(),
  };

  const serialized = JSON.stringify(payload)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

  const body = `window.__CNC_RUNTIME_CONFIG__=${serialized};`;

  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    },
  });
}

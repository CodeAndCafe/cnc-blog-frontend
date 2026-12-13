import { redirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { getCookie } from '@tanstack/react-start/server';

export const checkAuthSessionFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    const accessToken = getCookie('accessToken');
    const refreshToken = getCookie('refreshToken');
    const ssoToken = getCookie('ssoToken');

    return {
      authenticated: Boolean(accessToken || refreshToken || ssoToken),
    };
  },
);

function readDocumentCookie(name: string): string | null {
  if (typeof document === 'undefined' || !document.cookie) {
    return null;
  }

  const prefix = `${name}=`;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      const raw = trimmed.slice(prefix.length).trim();
      if (!raw) {
        return null;
      }
      try {
        return decodeURIComponent(raw);
      } catch {
        return raw;
      }
    }
  }

  return null;
}

export function hasClientAuthCookie(): boolean {
  return Boolean(
    readDocumentCookie('accessToken') ||
      readDocumentCookie('refreshToken') ||
      readDocumentCookie('ssoToken'),
  );
}

export async function hasAuthSession(): Promise<boolean> {
  if (typeof window !== 'undefined' && hasClientAuthCookie()) {
    return true;
  }

  const session = await checkAuthSessionFn();
  return Boolean(session?.authenticated);
}

type AuthGuardTarget =
  | string
  | {
      location?: {
        pathname?: string;
        searchStr?: string;
      };
    };

function resolveRedirectTarget(target?: AuthGuardTarget): string {
  if (typeof target === 'string' && target.startsWith('/')) {
    return target;
  }

  if (
    target &&
    typeof target === 'object' &&
    target.location?.pathname &&
    target.location.pathname.startsWith('/')
  ) {
    return `${target.location.pathname}${target.location.searchStr ?? ''}`;
  }

  return '/';
}

export async function requireAuthGuard(target?: AuthGuardTarget) {
  const authenticated = await hasAuthSession();
  if (!authenticated) {
    throw redirect({
      to: '/login',
      search: {
        redirect: resolveRedirectTarget(target),
      },
    });
  }
}

export async function redirectIfAuthenticatedGuard() {
  const authenticated = await hasAuthSession();
  if (authenticated) {
    throw redirect({
      to: '/',
    });
  }
}

import { Cookies } from '@/lib/cookies';

import { AUTH } from '@/constants/redirect';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function clearAuthCookies() {
  if (typeof window === 'undefined') return;
  const cookies = new Cookies();
  const opts = { path: '/' };
  cookies.remove('accessToken', opts);
  cookies.remove('ssoToken', opts);
  cookies.remove('refreshToken', opts);
  cookies.remove('userId', opts);
  cookies.remove('userRole', opts);
  cookies.remove('username', opts);
  cookies.remove('isLoggedIn', opts);
}

export const logoutAndRedirect = () => {
  clearAuthCookies();
  window.location.href = `/${AUTH.LOGIN}`;
};

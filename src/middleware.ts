import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

export async function middleware(req: NextRequest) {
  // Kiểm tra accessToken hoặc thông tin xác thực
  const accessToken = req.cookies.get('accessToken');
  const refreshToken = req.cookies.get('refreshToken');
  const ssoToken = req.cookies.get('ssoToken');
  const hasAuth = Boolean(
    accessToken?.value || refreshToken?.value || ssoToken?.value,
  );

  const authScreens = ['/login', '/create-account', '/forgot-password'];
  // Keep /messenger accessible so unauthenticated visitors see its built-in auth gate screen
  // while /messenger remains noindexed via next.config.js headers and robots.ts.
  const protectedRoutes = ['/new-post', '/cv-studio'];
  const { pathname } = req.nextUrl;
  const isProtectedRoute =
    protectedRoutes.includes(pathname) ||
    pathname === '/interviews' ||
    pathname.startsWith('/interviews/');

  // Nếu chưa đăng nhập và người dùng truy cập trang cần xác thực
  if (!hasAuth && isProtectedRoute) {
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('redirect', `${pathname}${req.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (hasAuth && authScreens.includes(pathname)) {
    return NextResponse.redirect(new URL('/', req.url)); // Chuyển hướng về trang chính
  }

  // Cho phép các route public (bao gồm /<username> CV pages)
  return NextResponse.next();
}

// Định nghĩa các route mà middleware sẽ áp dụng
export const config = {
  matcher: [
    '/((?!api(?:/|$)|_next/static|_next/image|favicon\\.ico$|robots\\.txt$|sitemap\\.xml$|manifest\\.webmanifest$|runtime-env\\.js$|(?:.*/)?opengraph-image(?:/|$)|(?:.*/)?twitter-image(?:/|$)|icon\\.png$|apple-icon\\.png$|brand/|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};

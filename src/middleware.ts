import { NextRequest, NextResponse } from 'next/server';
import { getToken } from 'next-auth/jwt';

export async function middleware(req: NextRequest) {
  const pathname = req.nextUrl.pathname;

  // ── Public routes - không cần auth ──────────────────────────
  const publicPaths = [
    '/dang-nhap',
    '/dang-ky',
    '/xem-phong',
    '/hoa-don/',
    // Public APIs
    '/api/auth/',
    '/api/phong-public',
    '/api/toa-nha-public',
    '/api/hoa-don-public/',
    '/api/seed',
    '/api/sms',      // SMS API dùng session check bên trong
  ];

  const isPublic = publicPaths.some(p => pathname.startsWith(p));
  if (isPublic) return NextResponse.next();

  // ── Protected dashboard routes ───────────────────────────────
  if (pathname.startsWith('/dashboard') || pathname.startsWith('/api/')) {
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
    if (!token) {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
      }
      const loginUrl = new URL('/dang-nhap', req.url);
      loginUrl.searchParams.set('callbackUrl', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/api/:path*',
    '/dang-nhap',
    '/dang-ky',
  ],
};

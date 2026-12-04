import { NextResponse, type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'
import {
  ROLE_COOKIE,
  ROLE_COOKIE_MAX_AGE,
  signRole,
  verifyRole,
  type AppRole,
} from '@/lib/auth/role-cookie'

const PUBLIC_ROUTES = ['/', '/gallery', '/about', '/dang-ky']
const AUTH_ROUTES = ['/auth/login', '/auth/callback', '/auth/unauthorized', '/auth/signout']

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (
    PUBLIC_ROUTES.some((r) => pathname === r) ||
    AUTH_ROUTES.some((r) => pathname.startsWith(r))
  ) {
    return NextResponse.next()
  }

  const { supabaseResponse, user, supabase } = await updateSession(request)

  if (!user) {
    const res = NextResponse.redirect(new URL('/auth/login', request.url))
    res.cookies.delete(ROLE_COOKIE)
    return res
  }

  // Fast path: cookie vai trò đã ký, đúng user và còn hạn
  let role: AppRole | null = await verifyRole(request.cookies.get(ROLE_COOKIE)?.value, user.id)

  if (!role) {
    // Slow path: đọc DB rồi lưu lại vào cookie đã ký
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, is_active')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    if (!profile || !profile.is_active || (profile.role !== 'admin' && profile.role !== 'staff')) {
      const reason = !profile ? 'no_profile' : !profile.is_active ? 'inactive' : 'unknown_role'
      await supabase.auth.signOut()
      const res = NextResponse.redirect(new URL(`/auth/unauthorized?reason=${reason}`, request.url))
      // Giữ cookie xóa phiên mà signOut() vừa đặt vào supabaseResponse
      supabaseResponse.cookies.getAll().forEach((c) => res.cookies.set(c))
      res.cookies.delete(ROLE_COOKIE)
      return res
    }

    role = profile.role as AppRole

    supabaseResponse.cookies.set(ROLE_COOKIE, await signRole(user.id, role), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: ROLE_COOKIE_MAX_AGE,
      path: '/',
    })
  }

  // Redirect nhưng vẫn mang theo cookie phiên (token vừa refresh) và cookie vai trò
  const redirectTo = (path: string) => {
    const res = NextResponse.redirect(new URL(path, request.url))
    supabaseResponse.cookies.getAll().forEach((c) => res.cookies.set(c))
    return res
  }

  if (pathname.startsWith('/admin') && role !== 'admin') return redirectTo('/staff')
  if (pathname.startsWith('/staff') && role !== 'staff') return redirectTo('/admin')

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}

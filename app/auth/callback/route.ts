import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ROLE_COOKIE } from '@/lib/auth/role-cookie'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')

  // Luôn bỏ cookie vai trò cũ: tránh dùng lại vai trò của người đăng nhập trước trên cùng máy
  cookies().delete(ROLE_COOKIE)

  const fail = (reason: string, detail?: string) => {
    const url = new URL('/auth/unauthorized', origin)
    url.searchParams.set('reason', reason)
    if (detail) url.searchParams.set('detail', detail.slice(0, 200))
    return NextResponse.redirect(url)
  }

  // Google/Supabase trả lỗi về qua query (vd: access_denied, disallowed_useragent)
  const oauthError = searchParams.get('error')
  if (oauthError) {
    const detail = searchParams.get('error_description') || oauthError
    console.error('[auth/callback] OAuth error:', oauthError, detail)
    return fail('oauth', detail)
  }

  if (!code) return fail('no_code')

  const supabase = createClient()
  const { error: sessionError } = await supabase.auth.exchangeCodeForSession(code)

  if (sessionError) {
    console.error('[auth/callback] exchangeCodeForSession:', sessionError.message)
    return fail('session', sessionError.message)
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Đã có phiên Supabase nhưng không được vào app → đăng xuất ngay, không để phiên treo
  const deny = async (reason: string) => {
    console.warn('[auth/callback] denied:', reason, user?.email)
    await supabase.auth.signOut()
    return fail(reason)
  }

  if (!user?.email) return deny('no_user')

  const admin = createAdminClient()

  // Lần đăng nhập đầu: liên kết profile theo email (không phân biệt hoa thường)
  const { data: unlinkedProfile, error: findError } = await admin
    .from('profiles')
    .select('id')
    .ilike('email', user.email)
    .is('auth_user_id', null)
    .eq('is_active', true)
    .maybeSingle()

  if (findError) console.error('[auth/callback] find profile:', findError.message)

  if (unlinkedProfile) {
    const { error: updateError } = await admin
      .from('profiles')
      .update({
        auth_user_id: user.id,
        full_name: user.user_metadata?.full_name || user.email,
        avatar_url: user.user_metadata?.avatar_url || null,
      })
      .eq('id', unlinkedProfile.id)
    if (updateError) console.error('[auth/callback] link profile:', updateError.message)
  }

  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('role, is_active')
    .eq('auth_user_id', user.id)
    .maybeSingle()

  if (profileError) console.error('[auth/callback] load profile:', profileError.message)

  if (!profile) return deny('no_profile')
  if (!profile.is_active) return deny('inactive')

  if (profile.role === 'admin') return NextResponse.redirect(`${origin}/admin`)
  if (profile.role === 'staff') return NextResponse.redirect(`${origin}/staff`)

  return deny('unknown_role')
}

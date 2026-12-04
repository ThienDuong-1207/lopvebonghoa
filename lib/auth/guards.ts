import { createClient } from '@/lib/supabase/server'

/**
 * Chặn mọi server action dành cho admin: phải đăng nhập, có hồ sơ,
 * đang hoạt động và có vai trò admin. Gọi ở dòng đầu tiên của action,
 * nhất là các action dùng service role (bỏ qua RLS).
 */
export async function requireAdmin() {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, is_active')
    .eq('auth_user_id', user.id)
    .maybeSingle()

  if (!profile || !profile.is_active || profile.role !== 'admin') {
    throw new Error('Forbidden')
  }

  return { supabase, user, profile }
}

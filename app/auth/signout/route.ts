import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { ROLE_COOKIE } from '@/lib/auth/role-cookie'

export async function POST(request: Request) {
  const supabase = createClient()
  await supabase.auth.signOut()
  const response = NextResponse.redirect(new URL('/', request.url))
  response.cookies.delete(ROLE_COOKIE)
  return response
}

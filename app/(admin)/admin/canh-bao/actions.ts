'use server'

import { requireAdmin } from '@/lib/auth/guards'
import { createAdminClient } from '@/lib/supabase/admin'

export async function resolveAlert(alertId: string) {
  await requireAdmin()

  const admin = createAdminClient()
  const { error } = await admin
    .from('alerts')
    .update({ resolved: true, resolved_at: new Date().toISOString() })
    .eq('id', alertId)

  if (error) throw new Error(error.message)
}

export async function markZaloSent(alertId: string) {
  await requireAdmin()

  const admin = createAdminClient()
  const { error } = await admin
    .from('alerts')
    .update({ zalo_sent_at: new Date().toISOString() })
    .eq('id', alertId)

  if (error) throw new Error(error.message)
}

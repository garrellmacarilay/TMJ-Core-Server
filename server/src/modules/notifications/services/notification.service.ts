import { createClient } from '@supabase/supabase-js'
import { getSupabaseAdmin } from '../../../config/supabaseAdmin'
import { isTmjRole, type TmjRole } from '../../../shared/auth/permissions'

export interface NotificationRow {
  id: string
  sender_id: string | null
  receiver_id: string
  title: string
  message: string
  type: 'Approval' | 'Decline' | 'Reminder' | 'Expiration' | 'Deployment'
  is_read: boolean
  created_at: string
}

export interface NotificationListQuery {
  limit: number
  offset: number
  unreadOnly: boolean
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value)
}

/** Normalize untrusted list query params; out-of-range values fall back to safe bounds. */
export function parseListQuery(query: Record<string, unknown>): NotificationListQuery {
  const int = (value: unknown, fallback: number) => {
    const n = Number(value)
    return Number.isInteger(n) ? n : fallback
  }
  return {
    limit: Math.min(100, Math.max(1, int(query.limit, 20))),
    offset: Math.max(0, int(query.offset, 0)),
    unreadOnly: query.unread === 'true',
  }
}

/**
 * Create a notification from a server workflow. TMJ-121 RLS grants users no
 * INSERT on `notifications` ("creation is server-only"), so this uses the
 * service role. Callers must already have authorized the triggering action.
 * Returns false instead of throwing so the action it reports on is not undone.
 *
 * Role targeting: every workflow names the role(s) the message is meant for (`audience`). The recipient's
 * profile is checked first, and a notification for someone whose role is not in the audience (or whose
 * profile is missing or inactive) is not created, so a wrong id or a changed role can never route a message
 * to the wrong kind of user.
 */
export async function createNotification(
  row: {
    sender_id: string | null
    receiver_id: string
    title: string
    message: string
    type: NotificationRow['type']
  },
  audience: readonly TmjRole[],
  admin: () => any = getSupabaseAdmin,
): Promise<boolean> {
  try {
    const client = admin()
    const { data: receiver, error: lookupError } = await client
      .from('profiles')
      .select('status, roles(name)')
      .eq('id', row.receiver_id)
      .maybeSingle()
    if (lookupError) throw lookupError
    const roleName = (Array.isArray(receiver?.roles) ? receiver.roles[0]?.name : receiver?.roles?.name) as string | undefined
    if (!receiver || receiver.status !== 'Active' || !isTmjRole(roleName) || !audience.includes(roleName)) {
      console.error(`[notifications] not created: the recipient is not an active ${audience.join(' / ')}.`)
      return false
    }
    const { error } = await client.from('notifications').insert(row)
    if (error) throw error
    return true
  } catch (err) {
    console.error('[notifications] create failed:', err instanceof Error ? err.message : err)
    return false
  }
}

/**
 * Self-service notifications for every authenticated non-Applicant role.
 * Runs under the caller's token so the `notifications_*_own` RLS policies
 * apply; the explicit receiver filter is defense in depth.
 */
export class NotificationService {
  private client(accessToken: string) {
    return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    })
  }

  async list(userId: string, accessToken: string, query: NotificationListQuery) {
    const client = this.client(accessToken)
    let rows = client
      .from('notifications')
      .select('id, sender_id, receiver_id, title, message, type, is_read, created_at', { count: 'exact' })
      .eq('receiver_id', userId)
    if (query.unreadOnly) rows = rows.eq('is_read', false)

    const [page, unread] = await Promise.all([
      rows.order('created_at', { ascending: false }).range(query.offset, query.offset + query.limit - 1),
      client
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('receiver_id', userId)
        .eq('is_read', false),
    ])
    if (page.error) throw new Error(page.error.message)
    if (unread.error) throw new Error(unread.error.message)

    return {
      data: (page.data ?? []) as NotificationRow[],
      count: page.count ?? 0,
      unread_count: unread.count ?? 0,
      limit: query.limit,
      offset: query.offset,
    }
  }

  /** Returns false when no row owned by the caller matched. */
  async markRead(userId: string, accessToken: string, id: string): Promise<boolean> {
    const { data, error } = await this.client(accessToken)
      .from('notifications')
      .update({ is_read: true, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('receiver_id', userId)
      .select('id')
    if (error) throw new Error(error.message)
    return (data ?? []).length > 0
  }

  async markAllRead(userId: string, accessToken: string): Promise<number> {
    const { data, error } = await this.client(accessToken)
      .from('notifications')
      .update({ is_read: true, updated_at: new Date().toISOString() })
      .eq('receiver_id', userId)
      .eq('is_read', false)
      .select('id')
    if (error) throw new Error(error.message)
    return (data ?? []).length
  }
}

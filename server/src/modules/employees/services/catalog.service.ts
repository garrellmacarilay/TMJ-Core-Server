import { createClient } from '@supabase/supabase-js'
import { writeAuditLog } from '../../../shared/utils/audit'

type Table = 'client_companies' | 'positions'
const NAME_COLUMN: Record<Table, 'company_name' | 'name'> = { client_companies: 'company_name', positions: 'name' }

const httpError = (status: number, message: string) => Object.assign(new Error(message), { status })

/**
 * Client factory and position catalogue (HR Staff, `catalog:manage`).
 * Runs under the caller's token so the TMJ-121 `*_insert_staff` /
 * `*_update_staff` policies apply. There is no delete here: factories are archived
 * through factory-deletion.controller, and positions are deactivated instead.
 */
export class CatalogService {
  private client(accessToken: string) {
    return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    })
  }

  /** Case-insensitive duplicate-name guard (no DB unique constraint exists). */
  private async assertUniqueName(accessToken: string, table: Table, name: string, exceptId?: string) {
    const column = NAME_COLUMN[table]
    // ilike with escaped wildcards = case-insensitive equality.
    const pattern = name.replace(/[\\%_]/g, (c) => `\\${c}`)
    let query = this.client(accessToken).from(table).select('id').ilike(column, pattern).limit(1)
    // A deleted factory frees its name; positions has no archived_at.
    if (table === 'client_companies') query = query.is('archived_at', null)
    if (exceptId) query = query.neq('id', exceptId)
    const { data, error } = await query
    if (error) throw new Error(error.message)
    if (data?.length) throw httpError(409, `"${name}" already exists.`)
  }

  async listPositions(accessToken: string) {
    const { data, error } = await this.client(accessToken)
      .from('positions')
      .select('id, name, description, active, created_at, updated_at')
      .order('name')
    if (error) throw new Error(error.message)
    return data ?? []
  }

  async create(accessToken: string, actingProfileId: string, table: Table, values: Record<string, unknown>, ipAddress?: string) {
    await this.assertUniqueName(accessToken, table, values[NAME_COLUMN[table]] as string)
    const { data, error } = await this.client(accessToken).from(table).insert(values).select('*').single()
    if (error) throw new Error(error.message)
    await writeAuditLog({
      profileId: actingProfileId, module: table, action: 'Create',
      newValues: data, ipAddress, accessToken,
    })
    return data
  }

  async update(accessToken: string, actingProfileId: string, table: Table, id: string, values: Record<string, unknown>, ipAddress?: string) {
    const client = this.client(accessToken)
    const { data: before, error: readError } = await client.from(table).select('*').eq('id', id).maybeSingle()
    if (readError) throw new Error(readError.message)
    if (!before || before.archived_at) throw httpError(404, 'Record not found.')
    const name = values[NAME_COLUMN[table]] as string | undefined
    if (name) await this.assertUniqueName(accessToken, table, name, id)

    const { data, error } = await client.from(table).update(values).eq('id', id).select('*').single()
    if (error) throw new Error(error.message)
    await writeAuditLog({
      profileId: actingProfileId, module: table, action: 'Update',
      oldValues: before, newValues: data, ipAddress, accessToken,
    })
    return data
  }
}

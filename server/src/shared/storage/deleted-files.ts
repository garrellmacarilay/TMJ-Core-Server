import { getSupabaseAdmin } from '../../config/supabaseAdmin'
import { deletePrivateFile, getB2Config } from './b2'

/** The pieces the cleanup needs, so tests can run without Supabase or Backblaze. */
export interface DeletedFilesDeps {
  admin: () => any
  remove: (key: string) => Promise<void>
  bucket: () => string
}

/**
 * Delete the stored files of deleted accounts and return how many are still waiting.
 *
 * delete_user_account() marks the file_assets rows in the same transaction that deletes the account. The row is
 * removed only after storage confirmed the deletion, so a failed file is retried on the next account deletion or
 * server start. Deleting the same key twice is harmless.
 */
export async function purgeDeletedFiles(deps: DeletedFilesDeps = {
  admin: getSupabaseAdmin,
  remove: deletePrivateFile,
  bucket: () => getB2Config().bucket,
}): Promise<number> {
  const table = () => deps.admin().from('file_assets')
  const { data, error } = await table()
    .select('id, bucket, storage_path, storage_provider')
    .not('delete_requested_at', 'is', null)
  if (error) throw new Error(error.message)

  let pending = 0
  for (const file of data ?? []) {
    try {
      // Another bucket, or an unknown one, would answer "deleted" for a key it never had, and the real file would be forgotten.
      if (file.storage_provider !== 'b2' || !file.storage_path || file.bucket !== deps.bucket()) {
        throw new Error('the file is not in the configured storage')
      }
      await deps.remove(file.storage_path)
      const { error: rowError } = await table().delete().eq('id', file.id)
      if (rowError) throw new Error(rowError.message)
    } catch (err: any) {
      pending += 1
      console.error(`[storage] file ${file.id} of a deleted account could not be removed yet:`, err?.message)
    }
  }
  return pending
}

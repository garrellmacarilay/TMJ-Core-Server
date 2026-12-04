import { getSupabaseAdmin } from '../../../config/supabaseAdmin'
import { createPrivateDownloadUrl, deletePrivateFile, uploadPrivateFile } from '../../../shared/storage/b2'
import { writeAuditLog } from '../../../shared/utils/audit'
import { AVATAR_MAX_BYTES, detectImageType, type AvatarImageType } from '../../../shared/utils/image'

/** The pieces of storage the service needs, so tests can run without Backblaze. */
export interface AvatarStorage {
  upload(profileId: string, buffer: Buffer, contentType: AvatarImageType): Promise<string>
  signedUrl(key: string): Promise<string>
  remove(key: string): Promise<void>
}

export const b2AvatarStorage: AvatarStorage = {
  async upload(profileId, buffer, contentType) {
    // Key: avatars/<profile id>/photo/<uuid>.<ext> — the same folder the profiles CHECK constraint enforces.
    return (await uploadPrivateFile({ ownerId: profileId, scope: 'avatars', category: 'photo', buffer, contentType })).key
  },
  signedUrl: (key) => createPrivateDownloadUrl(key, 'profile-photo'),
  remove: deletePrivateFile,
}

function httpError(status: number, message: string) {
  return Object.assign(new Error(message), { status })
}

export interface AvatarContext {
  ipAddress?: string
  accessToken?: string
}

/**
 * A user's own profile photo. Every method takes the profile id from the verified session, never from the
 * request, so a user can only ever touch their own photo. The database only lets this service write
 * `profiles.avatar_path` (service role) and its CHECK constraint refuses any path outside the row's own folder.
 */
export function createAvatarService(deps: { admin: () => any; storage: AvatarStorage; audit: typeof writeAuditLog } = {
  admin: getSupabaseAdmin,
  storage: b2AvatarStorage,
  audit: writeAuditLog,
}) {
  async function currentPath(profileId: string): Promise<string | null> {
    const { data, error } = await deps.admin().from('profiles').select('avatar_path').eq('id', profileId).maybeSingle()
    if (error) throw new Error(error.message)
    return data?.avatar_path ?? null
  }

  /** Short-lived signed URL of the user's photo, or null when they have none. */
  async function getUrl(profileId: string): Promise<string | null> {
    const path = await currentPath(profileId)
    return path ? deps.storage.signedUrl(path) : null
  }

  /** Validate, store and activate a new photo (replacing any previous one). Returns its signed URL. */
  async function set(profileId: string, buffer: Buffer, context: AvatarContext = {}): Promise<string> {
    if (buffer.length === 0) throw httpError(400, 'Choose a photo to upload.')
    if (buffer.length > AVATAR_MAX_BYTES) throw httpError(413, 'Photos can be at most 2 MB.')
    const contentType = detectImageType(buffer)
    if (!contentType) throw httpError(400, 'Only JPG, PNG or WebP photos are allowed.')

    const previous = await currentPath(profileId)
    const key = await deps.storage.upload(profileId, buffer, contentType)

    const { error } = await deps.admin().from('profiles').update({ avatar_path: key }).eq('id', profileId)
    if (error) {
      // Do not leave an orphaned file behind when the database refused the new path.
      await deps.storage.remove(key).catch(() => undefined)
      throw new Error(error.message)
    }
    if (previous) await deps.storage.remove(previous).catch((err) => console.error('[avatar] could not delete the previous photo:', err?.message))

    await deps.audit({
      profileId,
      module: 'profiles',
      action: 'Update',
      oldValues: { avatar: previous ? 'set' : 'none' },
      newValues: { avatar: 'set' },
      ipAddress: context.ipAddress,
      accessToken: context.accessToken,
    })
    return deps.storage.signedUrl(key)
  }

  /** Remove the user's photo (no-op when there is none). */
  async function remove(profileId: string, context: AvatarContext = {}): Promise<void> {
    const previous = await currentPath(profileId)
    if (!previous) return
    const { error } = await deps.admin().from('profiles').update({ avatar_path: null }).eq('id', profileId)
    if (error) throw new Error(error.message)
    await deps.storage.remove(previous).catch((err) => console.error('[avatar] could not delete the photo file:', err?.message))
    await deps.audit({
      profileId,
      module: 'profiles',
      action: 'Update',
      oldValues: { avatar: 'set' },
      newValues: { avatar: 'none' },
      ipAddress: context.ipAddress,
      accessToken: context.accessToken,
    })
  }

  /** Delete the stored file only, when the whole account is being deleted (RA 10173: nothing left behind). */
  async function purge(profileId: string): Promise<void> {
    const path = await currentPath(profileId)
    if (path) await deps.storage.remove(path)
  }

  return { getUrl, set, remove, purge }
}

export const avatarService = createAvatarService()

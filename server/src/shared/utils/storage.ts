import { supabase } from '../../config/supabase'

export interface UploadFileResult {
  fileAssetId: string
  bucket: string
  storagePath: string
}

/**
 * Register a file in `file_assets` so the applicant_documents row can reference
 * it. The actual bytes live in Backblaze B2 (uploaded by the client via
 * supabase.storage), so this function only records the metadata.
 */
export async function registerFileAsset(params: {
  uploadedBy: string
  originalFilename: string
  fileType: string | null
  fileSize: number | null
  bucket: string
  storagePath: string
  resourceType?: string
}): Promise<UploadFileResult> {
  const { data, error } = await supabase
    .from('file_assets')
    .insert({
      uploaded_by: params.uploadedBy,
      original_filename: params.originalFilename,
      file_type: params.fileType,
      file_size: params.fileSize,
      bucket: params.bucket,
      storage_path: params.storagePath,
      resource_type: params.resourceType ?? 'document',
    })
    .select('id, bucket, storage_path')
    .single()

  if (error) {
    throw new Error(error.message)
  }

  return {
    fileAssetId: data.id,
    bucket: data.bucket,
    storagePath: data.storage_path,
  }
}

export async function createSignedUrl(bucket: string, storagePath: string, expiresIn: number = 3600): Promise<string> {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(storagePath, expiresIn)
  if (error) {
    throw new Error(error.message)
  }
  return data.signedUrl
}
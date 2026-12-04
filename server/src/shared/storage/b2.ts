import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { createHash, randomUUID } from 'node:crypto'

export interface B2Config {
  endpoint: string
  region: string
  keyId: string
  applicationKey: string
  bucket: string
  signedUrlTtlSeconds: number
}

export function getB2Config(): B2Config {
  const values = {
    endpoint: process.env.B2_ENDPOINT,
    region: process.env.B2_REGION,
    keyId: process.env.B2_KEY_ID,
    applicationKey: process.env.B2_APPLICATION_KEY,
    bucket: process.env.B2_BUCKET,
  }
  const missing = Object.entries(values)
    .filter(([, value]) => !value)
    .map(([name]) => name)

  if (missing.length > 0) {
    throw new Error(`Backblaze B2 is not configured: ${missing.join(', ')}`)
  }

  const requestedTtl = Number(process.env.B2_SIGNED_URL_TTL_SECONDS ?? 300)
  const signedUrlTtlSeconds = Number.isInteger(requestedTtl)
    ? Math.min(Math.max(requestedTtl, 60), 900)
    : 300

  return {
    endpoint: values.endpoint!,
    region: values.region!,
    keyId: values.keyId!,
    applicationKey: values.applicationKey!,
    bucket: values.bucket!,
    signedUrlTtlSeconds,
  }
}

export function createB2Client(config: B2Config = getB2Config()): S3Client {
  return new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    forcePathStyle: true,
    credentials: {
      accessKeyId: config.keyId,
      secretAccessKey: config.applicationKey,
    },
  })
}

export interface B2UploadInput {
  ownerId: string
  scope: 'applicants' | 'workers' | 'generated' | 'avatars'
  category: string
  buffer: Buffer
  contentType: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp'
}

export interface B2UploadResult {
  bucket: string
  key: string
  checksumSha256: string
}

export async function uploadPrivateFile(input: B2UploadInput): Promise<B2UploadResult> {
  if (input.buffer.length === 0 || input.buffer.length > 10 * 1024 * 1024) {
    throw new Error('File size must be between 1 byte and 10 MB.')
  }

  const extensionByType: Record<B2UploadInput['contentType'], string> = {
    'application/pdf': 'pdf',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
  }
  const safeCategory = input.category.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '')
  if (!safeCategory) throw new Error('A valid document category is required.')

  const config = getB2Config()
  const client = createB2Client(config)
  const checksumSha256 = createHash('sha256').update(input.buffer).digest('hex')
  const key = `${input.scope}/${input.ownerId}/${safeCategory}/${randomUUID()}.${extensionByType[input.contentType]}`

  await client.send(new PutObjectCommand({
    Bucket: config.bucket,
    Key: key,
    Body: input.buffer,
    ContentType: input.contentType,
    ContentLength: input.buffer.length,
    ContentDisposition: 'attachment',
    ServerSideEncryption: 'AES256',
    Metadata: {
      owner_id: input.ownerId,
      sha256: checksumSha256,
    },
  }))

  return { bucket: config.bucket, key, checksumSha256 }
}

export async function createPrivateDownloadUrl(
  key: string,
  originalFilename?: string | null
): Promise<string> {
  if (!key || key.startsWith('/') || key.includes('..')) {
    throw new Error('Invalid private object key.')
  }

  const config = getB2Config()
  const client = createB2Client(config)
  const safeFilename = (originalFilename ?? 'document')
    .replace(/[\r\n"\\]/g, '_')
    .slice(0, 180)

  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: config.bucket,
      Key: key,
      ResponseContentDisposition: `attachment; filename="${safeFilename}"`,
    }),
    { expiresIn: config.signedUrlTtlSeconds }
  )
}

export async function deletePrivateFile(key: string): Promise<void> {
  if (!key || key.startsWith('/') || key.includes('..')) {
    throw new Error('Invalid private object key.')
  }

  const config = getB2Config()
  const client = createB2Client(config)
  await client.send(new DeleteObjectCommand({ Bucket: config.bucket, Key: key }))
}

import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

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

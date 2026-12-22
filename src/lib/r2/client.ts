import { S3Client } from '@aws-sdk/client-s3'

export interface R2Config {
  accountId: string
  bucketName: string
  accessKeyId: string
  secretAccessKey: string
  publicUrl: string
}

export function getR2PublicUrl(): string | null {
  const raw = process.env.NEXT_PUBLIC_R2_PUBLIC_URL?.trim()
  if (!raw) return null
  return raw.replace(/\/+$/, '')
}

export function getR2Config(): R2Config | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim()
  const bucketName = process.env.R2_BUCKET_NAME?.trim()
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim()
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim()
  const publicUrl = getR2PublicUrl()

  if (
    !accountId ||
    !bucketName ||
    !accessKeyId ||
    !secretAccessKey ||
    !publicUrl
  ) {
    return null
  }

  return {
    accountId,
    bucketName,
    accessKeyId,
    secretAccessKey,
    publicUrl,
  }
}

export function createR2Client(config: R2Config): S3Client {
  return new S3Client({
    region: 'auto',
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  })
}

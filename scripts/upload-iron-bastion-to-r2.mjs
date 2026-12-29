#!/usr/bin/env node
/**
 * Uploads all Iron Bastion WebP assets from `public/iron-bastion/` to Cloudflare R2
 * under the `iron-bastion/` prefix with immutable 1-year Cache-Control headers.
 *
 * Usage:
 *   node scripts/upload-iron-bastion-to-r2.mjs
 *   node scripts/upload-iron-bastion-to-r2.mjs --env /path/to/.env.local
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '..')
const assetsDir = path.join(repoRoot, 'public', 'iron-bastion')

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/)
  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eqIdx = line.indexOf('=')
    if (eqIdx === -1) continue
    const key = line.slice(0, eqIdx).trim()
    let val = line.slice(eqIdx + 1).trim()
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1)
    }
    if (!process.env[key]) {
      process.env[key] = val
    }
  }
}

const envArgIdx = process.argv.indexOf('--env')
const envFile =
  envArgIdx !== -1 && process.argv[envArgIdx + 1]
    ? path.resolve(process.argv[envArgIdx + 1])
    : path.join(repoRoot, '.env.local')

loadEnvFile(envFile)

const accountId = process.env.R2_ACCOUNT_ID?.trim()
const bucketName = process.env.R2_BUCKET_NAME?.trim()
const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim()
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim()
const publicUrl = (
  process.env.NEXT_PUBLIC_R2_PUBLIC_URL?.trim() || 'https://media.damienteo.com'
).replace(/\/+$/, '')

if (!accountId || !bucketName || !accessKeyId || !secretAccessKey) {
  console.error(
    'Missing R2 credentials. Ensure R2_ACCOUNT_ID, R2_BUCKET_NAME, R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY are set.'
  )
  process.exit(1)
}

const files = fs
  .readdirSync(assetsDir)
  .filter((name) => name.endsWith('.webp'))
  .sort()

if (files.length === 0) {
  console.error(`No .webp assets found in ${assetsDir}`)
  process.exit(1)
}

const client = new S3Client({
  region: 'auto',
  endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId, secretAccessKey },
})

let totalBytes = 0
let uploaded = 0
const CONCURRENCY = 6

async function uploadFile(name) {
  const fullPath = path.join(assetsDir, name)
  const body = fs.readFileSync(fullPath)
  const key = `iron-bastion/${name}`

  await client.send(
    new PutObjectCommand({
      Bucket: bucketName,
      Key: key,
      Body: body,
      ContentType: 'image/webp',
      CacheControl: 'public, max-age=31536000, immutable',
    })
  )

  totalBytes += body.length
  uploaded += 1
}

for (let i = 0; i < files.length; i += CONCURRENCY) {
  await Promise.all(files.slice(i, i + CONCURRENCY).map(uploadFile))
}

const totalMb = (totalBytes / (1024 * 1024)).toFixed(2)
console.log(
  `Uploaded ${uploaded}/${files.length} WebP assets (${totalMb} MB) to r2://${bucketName}/iron-bastion/`
)
console.log(`Public CDN URL: ${publicUrl}/iron-bastion/<filename>`)

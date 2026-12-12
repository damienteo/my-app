#!/usr/bin/env node
/**
 * Uploads ONLY the finalized travel items listed in `manifest_final.json` to
 * Cloudinary, reading untouched raw media files via `entry.source_uri` from the
 * Instagram export folder (`media/stories/<YYYYMM>/*`) and assigning each asset
 * the clean `public_id` derived from `entry.relative_path` under `travel/`.
 *
 * Never ingests `media/posts/` or filtered-out stories outside the manifest.
 *
 * Usage:
 *   node --experimental-strip-types scripts/upload-travel-cloudinary.ts \
 *     --manifest="<path/to/Instagram Travel Highlights/manifest_final.json>" \
 *     --export-dir="<path/to/instagram-damienteo3-2026-12-11-5K9nOXNj>" \
 *     [--dry-run] [--overwrite] [--concurrency=6] [--limit=N] [--prefix=travel]
 *
 * Required env vars (loaded from .env.local or shell):
 *   CLOUDINARY_CLOUD_NAME
 *   CLOUDINARY_API_KEY
 *   CLOUDINARY_API_SECRET
 */

import { createHash } from 'node:crypto'
import { promises as fs } from 'node:fs'
import path from 'node:path'

import { deriveCloudinaryPublicId } from '../src/lib/travel/projection.ts'
import type { ManifestEntry } from '../src/lib/travel/types.ts'

const CHECKPOINT_FILENAME = '.travel-upload-checkpoint.json'

async function loadDotEnvLocal() {
  try {
    const envPath = path.resolve(process.cwd(), '.env.local')
    const raw = await fs.readFile(envPath, 'utf8')
    for (const line of raw.split('\n')) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eqIndex = trimmed.indexOf('=')
      if (eqIndex === -1) continue
      const key = trimmed.slice(0, eqIndex).trim()
      const value = trimmed
        .slice(eqIndex + 1)
        .trim()
        .replace(/^["']|["']$/g, '')
      if (!process.env[key]) {
        process.env[key] = value
      }
    }
  } catch {
    // .env.local is optional when env vars are set in the shell
  }
}

function getFlagValue(args: string[], flag: string): string | undefined {
  const prefix = `${flag}=`
  const inline = args.find((arg) => arg.startsWith(prefix))
  if (inline) return inline.slice(prefix.length)
  const idx = args.indexOf(flag)
  if (idx !== -1 && args[idx + 1] && !args[idx + 1].startsWith('--')) {
    return args[idx + 1]
  }
  return undefined
}

function signParams(params: Record<string, string>, apiSecret: string): string {
  const sorted = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&')
  return createHash('sha1').update(`${sorted}${apiSecret}`).digest('hex')
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function uploadFileWithRetry(options: {
  filePath: string
  publicId: string
  resourceType: 'image' | 'video'
  overwrite: boolean
  cloudName: string
  apiKey: string
  apiSecret: string
  maxAttempts?: number
}): Promise<'uploaded' | 'skipped'> {
  const {
    filePath,
    publicId,
    resourceType,
    overwrite,
    cloudName,
    apiKey,
    apiSecret,
    maxAttempts = 3,
  } = options

  let lastError: unknown = null

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const timestamp = String(Math.floor(Date.now() / 1000))
      const paramsToSign: Record<string, string> = {
        overwrite: overwrite ? 'true' : 'false',
        public_id: publicId,
        timestamp,
        unique_filename: 'false',
        use_filename: 'false',
      }
      const signature = signParams(paramsToSign, apiSecret)

      const buffer = await fs.readFile(filePath)
      const blob = new Blob([buffer])
      const form = new FormData()
      form.append('file', blob, path.basename(filePath))
      form.append('api_key', apiKey)
      form.append('timestamp', timestamp)
      form.append('public_id', publicId)
      form.append('overwrite', overwrite ? 'true' : 'false')
      form.append('unique_filename', 'false')
      form.append('use_filename', 'false')
      form.append('signature', signature)

      const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${resourceType}/upload`
      const response = await fetch(endpoint, { method: 'POST', body: form })
      const data = (await response.json()) as {
        existing?: boolean
        error?: { message?: string }
      }

      if (!response.ok) {
        throw new Error(
          data.error?.message ?? `Cloudinary upload failed (${response.status})`
        )
      }

      return data.existing ? 'skipped' : 'uploaded'
    } catch (err) {
      lastError = err
      if (attempt < maxAttempts) {
        await sleep(800 * attempt)
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(String(lastError ?? 'Upload failed'))
}

async function loadCheckpoint(checkpointPath: string): Promise<Set<string>> {
  try {
    const raw = await fs.readFile(checkpointPath, 'utf8')
    const parsed = JSON.parse(raw) as string[]
    return new Set(Array.isArray(parsed) ? parsed : [])
  } catch {
    return new Set()
  }
}

async function saveCheckpoint(
  checkpointPath: string,
  completed: Set<string>
): Promise<void> {
  await fs.writeFile(
    checkpointPath,
    JSON.stringify([...completed].sort(), null, 2),
    'utf8'
  )
}

async function main() {
  await loadDotEnvLocal()

  const args = process.argv.slice(2)
  const dryRun = args.includes('--dry-run')
  const overwrite = args.includes('--overwrite')
  const prefix = getFlagValue(args, '--prefix') ?? 'travel'
  const concurrency = Math.max(
    1,
    Math.min(12, Number(getFlagValue(args, '--concurrency') ?? 6))
  )
  const limitRaw = getFlagValue(args, '--limit')
  const limit = limitRaw ? Math.max(1, Number(limitRaw)) : null

  const manifestArg = getFlagValue(args, '--manifest')
  const exportDirArg = getFlagValue(args, '--export-dir')

  if (!manifestArg || !exportDirArg) {
    console.error(
      [
        'Usage:',
        '  node --experimental-strip-types scripts/upload-travel-cloudinary.ts \\',
        '    --manifest="<path/to/manifest_final.json>" \\',
        '    --export-dir="<path/to/instagram-damienteo3-...>" \\',
        '    [--dry-run] [--overwrite] [--concurrency=6] [--limit=N] [--prefix=travel]',
      ].join('\n')
    )
    process.exit(1)
  }

  const manifestPath = path.resolve(process.cwd(), manifestArg)
  const exportDir = path.resolve(process.cwd(), exportDirArg)
  const checkpointPath = path.resolve(process.cwd(), CHECKPOINT_FILENAME)

  const rawManifest = await fs.readFile(manifestPath, 'utf8')
  const allEntries = JSON.parse(rawManifest) as ManifestEntry[]
  const entries = limit ? allEntries.slice(0, limit) : allEntries

  if (entries.length === 0) {
    console.log('Manifest contains 0 entries.')
    return
  }

  const cloudName =
    process.env.CLOUDINARY_CLOUD_NAME ??
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const apiSecret = process.env.CLOUDINARY_API_SECRET

  if (!dryRun && (!cloudName || !apiKey || !apiSecret)) {
    console.error(
      'Missing Cloudinary credentials. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.'
    )
    process.exit(1)
  }

  const checkpoint = overwrite
    ? new Set<string>()
    : await loadCheckpoint(checkpointPath)

  // Verify source files exist and build upload queue
  interface UploadJob {
    index: number
    filePath: string
    sourceUri: string
    publicId: string
    resourceType: 'image' | 'video'
  }

  const jobs: UploadJob[] = []
  let missingFiles = 0
  let cachedSkips = 0

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i]
    const sourceUri = entry.source_uri?.trim()
    const relativePath = entry.relative_path?.trim()

    if (!sourceUri || !relativePath) {
      console.error(`[invalid] Entry #${i} missing source_uri or relative_path`)
      missingFiles++
      continue
    }

    // Safety guard: never ingest media/posts/ even if accidentally listed
    if (sourceUri.startsWith('media/posts/')) {
      console.warn(`[skip] Ignoring feed post outside stories: ${sourceUri}`)
      continue
    }

    const publicId = deriveCloudinaryPublicId(relativePath, prefix)
    if (!overwrite && checkpoint.has(publicId)) {
      cachedSkips++
      continue
    }

    const filePath = path.resolve(exportDir, sourceUri)
    try {
      await fs.access(filePath)
    } catch {
      console.error(`[missing] ${sourceUri} -> expected at ${filePath}`)
      missingFiles++
      continue
    }

    jobs.push({
      index: i + 1,
      filePath,
      sourceUri,
      publicId,
      resourceType: entry.media_type === 'video' ? 'video' : 'image',
    })
  }

  const imageCount = jobs.filter((j) => j.resourceType === 'image').length
  const videoCount = jobs.filter((j) => j.resourceType === 'video').length

  console.log(
    `Manifest: ${entries.length} items | Queued: ${jobs.length} (${imageCount} images, ${videoCount} videos) | Checkpoint skipped: ${cachedSkips} | Missing: ${missingFiles}`
  )

  if (dryRun) {
    for (const job of jobs.slice(0, 10)) {
      console.log(
        `[dry-run] (${job.resourceType}) ${job.sourceUri} -> ${job.publicId}`
      )
    }
    if (jobs.length > 10) {
      console.log(`... and ${jobs.length - 10} more items.`)
    }
    if (missingFiles > 0) process.exit(1)
    return
  }

  if (jobs.length === 0) {
    console.log('Nothing left to upload.')
    return
  }

  let cursor = 0
  let uploaded = 0
  let skipped = 0
  let failed = 0
  let processed = 0

  async function worker() {
    while (true) {
      const nextIdx = cursor++
      const job = jobs[nextIdx]
      if (!job) return

      try {
        const result = await uploadFileWithRetry({
          filePath: job.filePath,
          publicId: job.publicId,
          resourceType: job.resourceType,
          overwrite,
          cloudName: cloudName!,
          apiKey: apiKey!,
          apiSecret: apiSecret!,
        })
        checkpoint.add(job.publicId)
        processed++
        if (result === 'skipped') {
          skipped++
          console.log(`[${processed}/${jobs.length}] [skip] ${job.publicId}`)
        } else {
          uploaded++
          console.log(
            `[${processed}/${jobs.length}] [ok]   (${job.resourceType}) ${job.publicId}`
          )
        }
        if (processed % 25 === 0) {
          await saveCheckpoint(checkpointPath, checkpoint)
        }
      } catch (err) {
        failed++
        processed++
        const msg = err instanceof Error ? err.message : String(err)
        console.error(
          `[${processed}/${jobs.length}] [fail] ${job.publicId}: ${msg}`
        )
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, jobs.length) }, () => worker())
  )
  await saveCheckpoint(checkpointPath, checkpoint)

  console.log(
    `\nDone. Uploaded: ${uploaded}, Skipped (existing): ${skipped}, Skipped (checkpoint): ${cachedSkips}, Failed: ${failed}, Missing: ${missingFiles}`
  )
  if (failed > 0 || missingFiles > 0) process.exit(1)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

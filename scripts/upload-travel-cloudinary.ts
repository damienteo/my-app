#!/usr/bin/env node
/**
 * Batch-uploads a local travel export folder (YYYYMM/<city-slug>/<file>) to
 * Cloudinary, preserving the relative path (without extension) under `travel/`
 * as the `public_id`.
 *
 * Usage:
 *   node --experimental-strip-types scripts/upload-travel-cloudinary.ts <local-dir> [--dry-run] [--overwrite] [--prefix=travel]
 *
 * Required env vars (loaded from .env.local or shell):
 *   CLOUDINARY_CLOUD_NAME
 *   CLOUDINARY_API_KEY
 *   CLOUDINARY_API_SECRET
 */

import { createHash } from 'node:crypto'
import { promises as fs } from 'node:fs'
import path from 'node:path'

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.heic'])
const VIDEO_EXTENSIONS = new Set(['.mp4', '.mov', '.webm'])

function derivePublicId(relativePath: string, prefix: string): string {
  const normalized = relativePath.replace(/\\/g, '/').replace(/^\/+/, '')
  const withoutExt = normalized.replace(/\.[^/.]+$/, '')
  const cleanPrefix = prefix.replace(/^\/+|\/+$/g, '')
  if (!cleanPrefix || withoutExt.startsWith(`${cleanPrefix}/`)) {
    return withoutExt
  }
  return `${cleanPrefix}/${withoutExt}`
}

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

async function walkMediaFiles(
  rootDir: string,
  currentDir = rootDir
): Promise<string[]> {
  const entries = await fs.readdir(currentDir, { withFileTypes: true })
  const results: string[] = []

  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue
    const fullPath = path.join(currentDir, entry.name)
    if (entry.isDirectory()) {
      results.push(...(await walkMediaFiles(rootDir, fullPath)))
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase()
      if (IMAGE_EXTENSIONS.has(ext) || VIDEO_EXTENSIONS.has(ext)) {
        results.push(fullPath)
      }
    }
  }

  return results.sort()
}

function signParams(params: Record<string, string>, apiSecret: string): string {
  const sorted = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&')
  return createHash('sha1').update(`${sorted}${apiSecret}`).digest('hex')
}

async function uploadFile(options: {
  filePath: string
  publicId: string
  resourceType: 'image' | 'video'
  overwrite: boolean
  cloudName: string
  apiKey: string
  apiSecret: string
}): Promise<'uploaded' | 'skipped'> {
  const {
    filePath,
    publicId,
    resourceType,
    overwrite,
    cloudName,
    apiKey,
    apiSecret,
  } = options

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
}

async function main() {
  await loadDotEnvLocal()

  const args = process.argv.slice(2)
  const dryRun = args.includes('--dry-run')
  const overwrite = args.includes('--overwrite')
  const prefixArg = args.find((arg) => arg.startsWith('--prefix='))
  const prefix = prefixArg ? prefixArg.slice('--prefix='.length) : 'travel'
  const targetDir = args.find((arg) => !arg.startsWith('--'))

  if (!targetDir) {
    console.error(
      'Usage: node --experimental-strip-types scripts/upload-travel-cloudinary.ts <local-dir> [--dry-run] [--overwrite] [--prefix=travel]'
    )
    process.exit(1)
  }

  const resolvedRoot = path.resolve(process.cwd(), targetDir)
  const files = await walkMediaFiles(resolvedRoot)

  if (files.length === 0) {
    console.log(`No media files found in ${resolvedRoot}`)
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

  let uploaded = 0
  let skipped = 0
  let failed = 0

  for (const filePath of files) {
    const relativePath = path.relative(resolvedRoot, filePath)
    const ext = path.extname(filePath).toLowerCase()
    const resourceType: 'image' | 'video' = VIDEO_EXTENSIONS.has(ext)
      ? 'video'
      : 'image'
    const publicId = derivePublicId(relativePath, prefix)

    if (dryRun) {
      console.log(`[dry-run] (${resourceType}) ${relativePath} -> ${publicId}`)
      continue
    }

    try {
      const result = await uploadFile({
        filePath,
        publicId,
        resourceType,
        overwrite,
        cloudName: cloudName!,
        apiKey: apiKey!,
        apiSecret: apiSecret!,
      })
      if (result === 'skipped') {
        skipped++
        console.log(`[skip] ${publicId} (already exists)`)
      } else {
        uploaded++
        console.log(`[ok]   ${publicId}`)
      }
    } catch (err) {
      failed++
      const msg = err instanceof Error ? err.message : String(err)
      console.error(`[fail] ${publicId}: ${msg}`)
    }
  }

  if (!dryRun) {
    console.log(
      `\nDone. Uploaded: ${uploaded}, Skipped: ${skipped}, Failed: ${failed}`
    )
    if (failed > 0) process.exit(1)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

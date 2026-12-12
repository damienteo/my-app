#!/usr/bin/env node
/**
 * Reads a travel export manifest.json or manifest.csv, derives city-level map
 * coordinates (discarding raw EXIF GPS so coordinates are never exposed), and
 * idempotently upserts rows into Supabase `travel_media` keyed on
 * `cloudinary_public_id`.
 *
 * Usage:
 *   node --experimental-strip-types scripts/import-travel-manifest.ts <path/to/manifest.json|csv> [--dry-run] [--prefix=travel]
 *
 * Required env vars (loaded from .env.local or shell):
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 */

import { promises as fs } from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

import {
  deriveCloudinaryPublicId,
  projectLatLngToJapan,
  projectLatLngToWorld,
  resolveCountryCode,
  resolveJapanRegion,
} from '../src/lib/travel/projection'
import { TRAVEL_TAGS, type ManifestEntry } from '../src/lib/travel/types'

const VALID_TAGS = new Set<string>(TRAVEL_TAGS)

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
    // .env.local is optional
  }
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  fields.push(current.trim())
  return fields
}

function parseCsvManifest(content: string): ManifestEntry[] {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  if (lines.length < 2) return []

  const headers = parseCsvLine(lines[0])
  const entries: ManifestEntry[] = []

  for (const line of lines.slice(1)) {
    const values = parseCsvLine(line)
    const record: Record<string, string> = {}
    headers.forEach((header, idx) => {
      record[header] = values[idx] ?? ''
    })

    const rawTags = record.tags ?? ''
    const tags = rawTags
      .split(/[|;,]/)
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)

    entries.push({
      relative_path: record.relative_path || undefined,
      cloudinary_public_id: record.cloudinary_public_id || undefined,
      media_type: record.media_type === 'video' ? 'video' : 'image',
      captured_at: record.captured_at ?? '',
      country: record.country ?? '',
      country_code: record.country_code || undefined,
      region: record.region || null,
      city: record.city ?? '',
      landmark: record.landmark ?? '',
      tags,
      latitude: record.latitude ? Number(record.latitude) : null,
      longitude: record.longitude ? Number(record.longitude) : null,
      pin_x: record.pin_x ? Number(record.pin_x) : null,
      pin_y: record.pin_y ? Number(record.pin_y) : null,
      japan_pin_x: record.japan_pin_x ? Number(record.japan_pin_x) : null,
      japan_pin_y: record.japan_pin_y ? Number(record.japan_pin_y) : null,
      notes: record.notes || null,
      related_post_slug: record.related_post_slug || null,
    })
  }

  return entries
}

function transformEntry(entry: ManifestEntry, prefix: string) {
  const publicId =
    entry.cloudinary_public_id?.trim() ||
    (entry.relative_path
      ? deriveCloudinaryPublicId(entry.relative_path, prefix)
      : '')

  if (!publicId) {
    throw new Error(
      `Entry missing both cloudinary_public_id and relative_path (${entry.city} / ${entry.landmark})`
    )
  }

  const countryCode =
    entry.country_code?.trim().toUpperCase() ||
    resolveCountryCode(entry.country)

  const hasLatLng =
    typeof entry.latitude === 'number' &&
    Number.isFinite(entry.latitude) &&
    typeof entry.longitude === 'number' &&
    Number.isFinite(entry.longitude)

  const worldPin =
    typeof entry.pin_x === 'number' && typeof entry.pin_y === 'number'
      ? { pinX: entry.pin_x, pinY: entry.pin_y }
      : hasLatLng
        ? projectLatLngToWorld(entry.latitude!, entry.longitude!)
        : { pinX: 50, pinY: 50 }

  let japanPin: { japanPinX: number; japanPinY: number } | null = null
  if (
    typeof entry.japan_pin_x === 'number' &&
    typeof entry.japan_pin_y === 'number'
  ) {
    japanPin = { japanPinX: entry.japan_pin_x, japanPinY: entry.japan_pin_y }
  } else if (countryCode === 'JP' && hasLatLng) {
    japanPin = projectLatLngToJapan(entry.latitude!, entry.longitude!)
  }

  const region =
    entry.region ??
    (countryCode === 'JP'
      ? resolveJapanRegion(entry.city, entry.latitude ?? undefined)
      : null)

  const tags = (entry.tags ?? [])
    .map((t) => t.trim().toLowerCase())
    .filter((t) => VALID_TAGS.has(t))

  return {
    cloudinary_public_id: publicId,
    media_type: entry.media_type === 'video' ? 'video' : 'image',
    captured_at: entry.captured_at,
    country: entry.country,
    country_code: countryCode,
    region,
    city: entry.city,
    landmark: entry.landmark,
    tags,
    pin_x: worldPin.pinX,
    pin_y: worldPin.pinY,
    japan_pin_x: japanPin?.japanPinX ?? null,
    japan_pin_y: japanPin?.japanPinY ?? null,
    notes: entry.notes ?? null,
    related_post_slug: entry.related_post_slug ?? null,
  }
}

async function main() {
  await loadDotEnvLocal()

  const args = process.argv.slice(2)
  const dryRun = args.includes('--dry-run')
  const prefixArg = args.find((arg) => arg.startsWith('--prefix='))
  const prefix = prefixArg ? prefixArg.slice('--prefix='.length) : 'travel'
  const manifestPath = args.find((arg) => !arg.startsWith('--'))

  if (!manifestPath) {
    console.error(
      'Usage: node --experimental-strip-types scripts/import-travel-manifest.ts <manifest.json|manifest.csv> [--dry-run] [--prefix=travel]'
    )
    process.exit(1)
  }

  const resolvedPath = path.resolve(process.cwd(), manifestPath)
  const raw = await fs.readFile(resolvedPath, 'utf8')
  const entries: ManifestEntry[] = resolvedPath.endsWith('.csv')
    ? parseCsvManifest(raw)
    : (JSON.parse(raw) as ManifestEntry[])

  if (entries.length === 0) {
    console.log('Manifest contains 0 entries.')
    return
  }

  const rows = entries.map((entry) => transformEntry(entry, prefix))

  if (dryRun) {
    console.log(`[dry-run] Parsed ${rows.length} rows (raw GPS stripped):`)
    console.log(JSON.stringify(rows.slice(0, 5), null, 2))
    if (rows.length > 5) {
      console.log(`... and ${rows.length - 5} more rows.`)
    }
    return
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.'
    )
    process.exit(1)
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data, error } = await supabase
    .from('travel_media')
    .upsert(rows, { onConflict: 'cloudinary_public_id' })
    .select('cloudinary_public_id')

  if (error) {
    console.error(`Supabase upsert failed: ${error.message}`)
    process.exit(1)
  }

  console.log(`Upserted ${data?.length ?? rows.length} travel_media rows.`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

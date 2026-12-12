#!/usr/bin/env node
/**
 * Reads `manifest_final.json` (or CSV), resolves city-level map coordinates
 * (averaging EXIF coords per city when present, falling back to built-in city
 * centers so `latitude: null` manual_review entries never land in the ocean,
 * and discarding all raw EXIF GPS), and idempotently batch-upserts rows into
 * Supabase `travel_media` keyed on `cloudinary_public_id`.
 *
 * Usage:
 *   node --experimental-strip-types scripts/import-travel-manifest.ts \
 *     "<path/to/Instagram Travel Highlights/manifest_final.json>" \
 *     [--dry-run] [--prefix=travel] [--batch-size=200]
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
  lookupCityLatLng,
  projectLatLngToJapan,
  projectLatLngToWorld,
  resolveCountryCode,
  resolveJapanRegion,
} from '../src/lib/travel/projection.ts'
import { TRAVEL_TAGS, type ManifestEntry } from '../src/lib/travel/types.ts'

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

function getFlagValue(args: string[], flag: string): string | undefined {
  const prefix = `${flag}=`
  const inline = args.find((arg) => arg.startsWith(prefix))
  if (inline) return inline.slice(prefix.length)
  return undefined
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
      source_uri: record.source_uri || undefined,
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
      location_source: record.location_source || null,
      story_title: record.story_title || null,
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

function cityKey(countryCode: string, city: string): string {
  return `${countryCode}::${city.trim().toLowerCase()}`
}

/**
 * Aggregates EXIF lat/lng by (countryCode, city) so every photo in a city
 * shares a single city-level centroid (privacy-preserving, and fills in
 * `latitude: null` manual_review entries from sibling photos in the same city).
 */
function buildCityCentroids(
  entries: ManifestEntry[]
): Map<string, { lat: number; lon: number }> {
  const sums = new Map<
    string,
    { latSum: number; lonSum: number; count: number }
  >()

  for (const entry of entries) {
    if (
      typeof entry.latitude === 'number' &&
      Number.isFinite(entry.latitude) &&
      typeof entry.longitude === 'number' &&
      Number.isFinite(entry.longitude)
    ) {
      const code = resolveCountryCode(entry.country, entry.country_code)
      const key = cityKey(code, entry.city)
      const acc = sums.get(key) ?? { latSum: 0, lonSum: 0, count: 0 }
      acc.latSum += entry.latitude
      acc.lonSum += entry.longitude
      acc.count += 1
      sums.set(key, acc)
    }
  }

  const centroids = new Map<string, { lat: number; lon: number }>()
  for (const [key, acc] of sums.entries()) {
    centroids.set(key, {
      lat: acc.latSum / acc.count,
      lon: acc.lonSum / acc.count,
    })
  }
  return centroids
}

async function main() {
  await loadDotEnvLocal()

  const args = process.argv.slice(2)
  const dryRun = args.includes('--dry-run')
  const prefix = getFlagValue(args, '--prefix') ?? 'travel'
  const batchSize = Math.max(
    20,
    Math.min(500, Number(getFlagValue(args, '--batch-size') ?? 200))
  )
  const manifestPath = args.find((arg) => !arg.startsWith('--'))

  if (!manifestPath) {
    console.error(
      'Usage: node --experimental-strip-types scripts/import-travel-manifest.ts <path/to/manifest_final.json> [--dry-run] [--prefix=travel] [--batch-size=200]'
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

  const cityCentroids = buildCityCentroids(entries)
  const countryFallbackCities = new Set<string>()
  const unmappedCities = new Set<string>()
  const tripKeys = new Set<string>()
  const countries = new Set<string>()

  const rows = entries.map((entry) => {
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

    const countryCode = resolveCountryCode(entry.country, entry.country_code)
    countries.add(`${entry.country} (${countryCode})`)
    const yyyymm = entry.captured_at.slice(0, 7).replace('-', '')
    tripKeys.add(`${yyyymm}::${entry.city}`)

    // Resolve city-level coordinates (never store raw EXIF GPS):
    // 1. Explicit pin_x/pin_y if already provided
    // 2. Aggregated city centroid from EXIF entries in the same city
    // 3. Built-in city dictionary -> country center fallback
    const key = cityKey(countryCode, entry.city)
    const centroid = cityCentroids.get(key)
    let resolvedLatLon: { lat: number; lon: number } | null = centroid ?? null

    if (!resolvedLatLon) {
      const lookup = lookupCityLatLng(entry.country, entry.city)
      if (lookup) {
        resolvedLatLon = { lat: lookup.lat, lon: lookup.lon }
        if (lookup.source === 'country') {
          countryFallbackCities.add(`${entry.city}, ${entry.country}`)
        }
      } else {
        unmappedCities.add(`${entry.city}, ${entry.country}`)
      }
    }

    const worldPin =
      typeof entry.pin_x === 'number' && typeof entry.pin_y === 'number'
        ? { pinX: entry.pin_x, pinY: entry.pin_y }
        : resolvedLatLon
          ? projectLatLngToWorld(resolvedLatLon.lat, resolvedLatLon.lon)
          : { pinX: 50, pinY: 50 }

    let japanPin: { japanPinX: number; japanPinY: number } | null = null
    if (
      typeof entry.japan_pin_x === 'number' &&
      typeof entry.japan_pin_y === 'number'
    ) {
      japanPin = { japanPinX: entry.japan_pin_x, japanPinY: entry.japan_pin_y }
    } else if (countryCode === 'JP' && resolvedLatLon) {
      japanPin = projectLatLngToJapan(resolvedLatLon.lat, resolvedLatLon.lon)
    }

    const region =
      entry.region ??
      (countryCode === 'JP'
        ? resolveJapanRegion(entry.city, resolvedLatLon?.lat ?? undefined)
        : null)

    const tags = (entry.tags ?? [])
      .map((t) => t.trim().toLowerCase())
      .filter((t) => VALID_TAGS.has(t))

    const storyTitle = entry.story_title?.trim() || null

    return {
      cloudinary_public_id: publicId,
      media_type: entry.media_type === 'video' ? 'video' : 'image',
      captured_at: entry.captured_at,
      country: entry.country,
      country_code: countryCode,
      region,
      city: entry.city,
      landmark: entry.landmark || entry.city,
      tags,
      pin_x: worldPin.pinX,
      pin_y: worldPin.pinY,
      japan_pin_x: japanPin?.japanPinX ?? null,
      japan_pin_y: japanPin?.japanPinY ?? null,
      notes: entry.notes?.trim() || null,
      story_title: storyTitle,
      related_post_slug: entry.related_post_slug?.trim() || null,
    }
  })

  const imageCount = rows.filter((r) => r.media_type === 'image').length
  const videoCount = rows.filter((r) => r.media_type === 'video').length

  console.log(
    `Parsed ${rows.length} rows (${imageCount} images, ${videoCount} videos) across ${tripKeys.size} trips and ${countries.size} countries.`
  )
  if (countryFallbackCities.size > 0) {
    console.warn(
      `[note] ${countryFallbackCities.size} cities used country-center fallback (add to CITY_CENTER_COORDS if you want exact city placement):\n  - ${[...countryFallbackCities].sort().join('\n  - ')}`
    )
  }
  if (unmappedCities.size > 0) {
    console.warn(
      `[warn] ${unmappedCities.size} cities had no coordinates at all:\n  - ${[...unmappedCities].sort().join('\n  - ')}`
    )
  }

  if (dryRun) {
    console.log('\n[dry-run] Sample transformed rows (raw GPS stripped):')
    console.log(JSON.stringify(rows.slice(0, 3), null, 2))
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

  let totalUpserted = 0
  for (let i = 0; i < rows.length; i += batchSize) {
    const chunk = rows.slice(i, i + batchSize)
    const { data, error } = await supabase
      .from('travel_media')
      .upsert(chunk, { onConflict: 'cloudinary_public_id' })
      .select('cloudinary_public_id')

    if (error) {
      console.error(
        `Supabase upsert failed at batch ${Math.floor(i / batchSize) + 1}: ${error.message}`
      )
      process.exit(1)
    }

    totalUpserted += data?.length ?? chunk.length
    console.log(
      `[batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(rows.length / batchSize)}] Upserted ${totalUpserted}/${rows.length} rows`
    )
  }

  console.log(`\nDone. Upserted ${totalUpserted} travel_media rows.`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

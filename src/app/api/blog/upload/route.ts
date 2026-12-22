import crypto from 'crypto'
import { DeleteObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3'
import { NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/src/lib/supabase/server'
import { extractR2ObjectKeys } from '@/src/lib/blog/utils'
import { createR2Client, getR2Config } from '@/src/lib/r2/client'

const MIME_EXTENSIONS: Record<string, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/avif': 'avif',
}

function resolveExtension(file: File): string {
  const fromMime = MIME_EXTENSIONS[file.type.toLowerCase()]
  if (fromMime) return fromMime
  const match = /\.([a-zA-Z0-9]{2,5})$/.exec(file.name)
  return match ? match[1].toLowerCase() : 'webp'
}

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient()
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase is not configured' },
      { status: 503 }
    )
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const config = getR2Config()
  if (!config) {
    return NextResponse.json(
      { error: 'Cloudflare R2 is not configured' },
      { status: 503 }
    )
  }

  const incoming = await request.formData().catch(() => null)
  const file = incoming?.get('file')
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json(
      { error: 'Image file is required' },
      { status: 400 }
    )
  }

  const ext = resolveExtension(file)
  const uniqueId = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`
  const key = `portfolio-blog/${user.id}/${uniqueId}.${ext}`
  const buffer = Buffer.from(await file.arrayBuffer())

  try {
    const s3 = createR2Client(config)
    await s3.send(
      new PutObjectCommand({
        Bucket: config.bucketName,
        Key: key,
        Body: buffer,
        ContentType: file.type || 'image/webp',
        CacheControl: 'public, max-age=31536000, immutable',
      })
    )
  } catch {
    return NextResponse.json(
      { error: 'Cloudflare R2 upload failed' },
      { status: 502 }
    )
  }

  return NextResponse.json({ url: `${config.publicUrl}/${key}` })
}

export async function DELETE(request: Request) {
  const supabase = await createSupabaseServerClient()
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase is not configured' },
      { status: 503 }
    )
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const config = getR2Config()
  if (!config) {
    return NextResponse.json(
      { error: 'Cloudflare R2 is not configured' },
      { status: 503 }
    )
  }

  const body = (await request.json().catch(() => null)) as {
    sources?: Array<string | null | undefined>
  } | null
  const keys = extractR2ObjectKeys(
    body?.sources ?? [],
    config.publicUrl,
    `portfolio-blog/${user.id}/`
  )

  if (keys.length === 0) {
    return NextResponse.json({ deleted: 0 })
  }

  const s3 = createR2Client(config)
  await Promise.all(
    keys.map((key) =>
      s3.send(
        new DeleteObjectCommand({
          Bucket: config.bucketName,
          Key: key,
        })
      )
    )
  )

  return NextResponse.json({ deleted: keys.length })
}

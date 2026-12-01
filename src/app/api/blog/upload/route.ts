import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/src/lib/supabase/server'
import { extractCloudinaryPublicIds } from '@/src/lib/blog/utils'

function getCloudinaryConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const apiSecret = process.env.CLOUDINARY_API_SECRET
  if (!cloudName || !apiKey || !apiSecret) {
    return null
  }
  return { cloudName, apiKey, apiSecret }
}

function signCloudinaryParams(
  params: Record<string, string>,
  apiSecret: string
): string {
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&')
  return crypto.createHash('sha1').update(`${toSign}${apiSecret}`).digest('hex')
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

  const config = getCloudinaryConfig()
  if (!config) {
    return NextResponse.json(
      { error: 'Cloudinary is not configured' },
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

  const timestamp = String(Math.floor(Date.now() / 1000))
  const folder = `portfolio-blog/${user.id}`
  const signature = signCloudinaryParams(
    { folder, timestamp },
    config.apiSecret
  )

  const formData = new FormData()
  formData.append('file', file)
  formData.append('api_key', config.apiKey)
  formData.append('timestamp', timestamp)
  formData.append('folder', folder)
  formData.append('signature', signature)

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`,
    { method: 'POST', body: formData }
  )
  const data = (await res.json().catch(() => null)) as {
    secure_url?: string
    error?: { message?: string }
  } | null

  if (!res.ok || !data?.secure_url) {
    return NextResponse.json(
      { error: data?.error?.message ?? 'Cloudinary upload failed' },
      { status: 502 }
    )
  }

  return NextResponse.json({ url: data.secure_url })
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

  const config = getCloudinaryConfig()
  if (!config) {
    return NextResponse.json(
      { error: 'Cloudinary is not configured' },
      { status: 503 }
    )
  }

  const body = (await request.json().catch(() => null)) as {
    sources?: Array<string | null | undefined>
  } | null
  const publicIds = extractCloudinaryPublicIds(
    body?.sources ?? [],
    `portfolio-blog/${user.id}/`
  )

  if (publicIds.length === 0) {
    return NextResponse.json({ deleted: 0 })
  }

  await Promise.all(
    publicIds.map(async (publicId) => {
      const timestamp = String(Math.floor(Date.now() / 1000))
      const signature = signCloudinaryParams(
        { public_id: publicId, timestamp },
        config.apiSecret
      )
      const formData = new FormData()
      formData.append('public_id', publicId)
      formData.append('api_key', config.apiKey)
      formData.append('timestamp', timestamp)
      formData.append('signature', signature)

      await fetch(
        `https://api.cloudinary.com/v1_1/${config.cloudName}/image/destroy`,
        { method: 'POST', body: formData }
      )
    })
  )

  return NextResponse.json({ deleted: publicIds.length })
}

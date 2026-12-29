import React from 'react'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { requireMfa } from '@/src/lib/supabase/requireMfa'
import type { JpProject } from '@/src/lib/textbook/types'
import PageContainer from '../components/layout/PageContainer'
import TextbookClient from './TextbookClient'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'JP-EN Translator',
  description:
    'Private Japanese-to-English image translator organized by projects and chapters, with structured line breakdowns and optional natural Japanese audio read-outs.',
  robots: {
    index: false,
    follow: false,
  },
}

interface InitialProjectRow {
  id: string
  title: string
  description: string | null
  created_at: string
  updated_at: string
  jp_chapters?: { count: number }[]
}

export default async function TranslatePage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  const auth = await requireMfa()

  if (!auth.ok) {
    redirect(`/${locale}/transcribe/login?next=/translate`)
  }

  const { data } = await auth.supabase
    .from('jp_projects')
    .select(
      'id, title, description, created_at, updated_at, jp_chapters(count)'
    )
    .eq('user_id', auth.user.id)
    .order('updated_at', { ascending: false })
    .limit(50)

  const initialProjects: JpProject[] = (
    (data ?? []) as InitialProjectRow[]
  ).map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    chapterCount: row.jp_chapters?.[0]?.count ?? 0,
  }))

  return (
    <PageContainer width="full">
      <TextbookClient initialProjects={initialProjects} />
    </PageContainer>
  )
}

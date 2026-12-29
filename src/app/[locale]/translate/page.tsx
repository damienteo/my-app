import React from 'react'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { requireMfa } from '@/src/lib/supabase/requireMfa'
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

export default async function TextbookPage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  const auth = await requireMfa()

  if (!auth.ok) {
    redirect(`/${locale}/transcribe/login?next=/translate`)
  }

  return (
    <PageContainer width="full">
      <TextbookClient />
    </PageContainer>
  )
}

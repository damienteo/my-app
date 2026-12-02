import React from 'react'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { requireMfa } from '@/src/lib/supabase/requireMfa'
import PageContainer from '../components/layout/PageContainer'
import TranscribeClient from './TranscribeClient'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'Metadata.transcribe' })
  const safeLocale = locale === 'jp' ? 'jp' : 'en'

  return {
    title: t('title'),
    description: t('description'),
    robots: {
      index: false,
      follow: false,
    },
    manifest: `/${safeLocale}/transcribe/manifest.webmanifest`,
    appleWebApp: {
      capable: true,
      statusBarStyle: 'black-translucent',
      title: t('title'),
    },
  }
}

export default async function TranscribePage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  const auth = await requireMfa()

  if (!auth.ok) {
    redirect(`/${locale}/blog/login?next=/transcribe`)
  }

  return (
    <PageContainer width="prose">
      <TranscribeClient />
    </PageContainer>
  )
}

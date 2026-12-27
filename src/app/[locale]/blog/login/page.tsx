import React from 'react'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import MfaLoginForm from '../../components/auth/MfaLoginForm'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'BlogPage.login' })
  return {
    title: t('title'),
    robots: { index: false, follow: false },
  }
}

export default async function BlogLoginPage() {
  const t = await getTranslations('BlogPage.login')
  const blogT = await getTranslations('BlogPage')

  return (
    <MfaLoginForm
      title={t('title')}
      subtitle={t('subtitle')}
      defaultNext="/blog/editor"
      totpFriendlyName="Portfolio Blog"
      backLink={{ href: '/blog', label: blogT('backToBlog') }}
      idPrefix="blog-login"
    />
  )
}

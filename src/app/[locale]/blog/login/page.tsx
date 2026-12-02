'use client'

import React from 'react'
import { useTranslations } from 'next-intl'
import MfaLoginForm from '../../components/auth/MfaLoginForm'

export default function BlogLoginPage() {
  const t = useTranslations('BlogPage.login')
  const blogT = useTranslations('BlogPage')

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

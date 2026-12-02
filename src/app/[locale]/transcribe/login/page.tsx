'use client'

import React from 'react'
import { useTranslations } from 'next-intl'
import MfaLoginForm from '../../components/auth/MfaLoginForm'

export default function TranscribeLoginPage() {
  const t = useTranslations('TranscribePage.login')

  return (
    <MfaLoginForm
      title={t('title')}
      subtitle={t('subtitle')}
      defaultNext="/transcribe"
      totpFriendlyName="Japanese Live Practice"
      idPrefix="transcribe-login"
    />
  )
}

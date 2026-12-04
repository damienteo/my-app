import type { Metadata } from 'next'
import React from 'react'
import ScopedIntlProvider from '@/src/i18n/ScopedIntlProvider'

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
}

export default function TranscribeLoginLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ScopedIntlProvider namespaces={['TranscribePage', 'BlogPage']}>
      {children}
    </ScopedIntlProvider>
  )
}

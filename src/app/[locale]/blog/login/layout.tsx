import React from 'react'
import ScopedIntlProvider from '@/src/i18n/ScopedIntlProvider'

export default function BlogLoginLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ScopedIntlProvider namespaces={['BlogPage']}>
      {children}
    </ScopedIntlProvider>
  )
}

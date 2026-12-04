import React from 'react'
import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getMessages } from 'next-intl/server'

export function pickMessages(
  messages: Record<string, unknown>,
  namespaces: string[]
): Record<string, unknown> {
  const picked: Record<string, unknown> = {}
  for (const ns of namespaces) {
    if (ns in messages) {
      picked[ns] = messages[ns]
    }
  }
  return picked
}

export default async function ScopedIntlProvider({
  namespaces,
  children,
}: {
  namespaces: string[]
  children: React.ReactNode
}) {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()])
  return (
    <NextIntlClientProvider
      locale={locale}
      messages={pickMessages(messages as Record<string, unknown>, namespaces)}
    >
      {children}
    </NextIntlClientProvider>
  )
}

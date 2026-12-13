import React from 'react'

import { generatePageMetadata } from '../../../lib/pageMetadata'
import ScopedIntlProvider from '../../../i18n/ScopedIntlProvider'
import TypingGameClient from './TypingGameClient'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  return generatePageMetadata({ params, page: 'typingGame' })
}

export default function TypingGamePage() {
  return (
    <ScopedIntlProvider namespaces={['TypingGamePage']}>
      <TypingGameClient />
    </ScopedIntlProvider>
  )
}

import React from 'react'

import { generatePageMetadata } from '../../../lib/pageMetadata'
import ScopedIntlProvider from '../../../i18n/ScopedIntlProvider'
import IronBastionClient from './IronBastionClient'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  return generatePageMetadata({ params, page: 'ironBastion' })
}

export default function IronBastionPage() {
  return (
    <ScopedIntlProvider namespaces={['IronBastionPage']}>
      <IronBastionClient />
    </ScopedIntlProvider>
  )
}

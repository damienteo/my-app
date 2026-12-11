import React from 'react'

import { generatePageMetadata } from '../../../lib/pageMetadata'
import ScopedIntlProvider from '../../../i18n/ScopedIntlProvider'
import JapanTaxPageClient from './JapanTaxPageClient'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  return generatePageMetadata({ params, page: 'japanTax' })
}

const JapanTaxPage: React.FunctionComponent = () => {
  return (
    <ScopedIntlProvider namespaces={['JapanTaxPage']}>
      <JapanTaxPageClient />
    </ScopedIntlProvider>
  )
}

export default JapanTaxPage

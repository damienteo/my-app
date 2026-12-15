import React from 'react'

import { generatePageMetadata } from '../../../lib/pageMetadata'
import ScopedIntlProvider from '../../../i18n/ScopedIntlProvider'
import SgLifeExpectancyPageClient from './SgLifeExpectancyPageClient'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  return generatePageMetadata({ params, page: 'sgLifeExpectancy' })
}

const SgLifeExpectancyPage: React.FunctionComponent = () => {
  return (
    <ScopedIntlProvider namespaces={['SgLifeExpectancyPage']}>
      <SgLifeExpectancyPageClient />
    </ScopedIntlProvider>
  )
}

export default SgLifeExpectancyPage

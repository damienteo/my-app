import React from 'react'

import { generatePageMetadata } from '../../../lib/pageMetadata'
import ScopedIntlProvider from '../../../i18n/ScopedIntlProvider'
import DailyChecksClient from './DailyChecksClient'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  return generatePageMetadata({ params, page: 'dailyChecks' })
}

const DailyChecks: React.FunctionComponent = () => {
  return (
    <ScopedIntlProvider namespaces={['DailyChecksPage']}>
      <DailyChecksClient />
    </ScopedIntlProvider>
  )
}

export default DailyChecks

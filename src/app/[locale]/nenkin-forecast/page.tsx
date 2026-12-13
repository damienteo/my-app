import React from 'react'

import { generatePageMetadata } from '../../../lib/pageMetadata'
import ScopedIntlProvider from '../../../i18n/ScopedIntlProvider'
import NenkinForecastPageClient from './NenkinForecastPageClient'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  return generatePageMetadata({ params, page: 'nenkinForecast' })
}

const NenkinForecastPage: React.FunctionComponent = () => {
  return (
    <ScopedIntlProvider namespaces={['NenkinForecastPage']}>
      <NenkinForecastPageClient />
    </ScopedIntlProvider>
  )
}

export default NenkinForecastPage

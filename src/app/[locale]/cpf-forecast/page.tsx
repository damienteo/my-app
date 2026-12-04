import React from 'react'

import { generatePageMetadata } from '../../../lib/pageMetadata'
import ScopedIntlProvider from '../../../i18n/ScopedIntlProvider'
import CPFForecastPageClient from './CPFForecastPageClient'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  return generatePageMetadata({ params, page: 'cpfForecast' })
}

const CPFForecast: React.FunctionComponent = () => {
  return (
    <ScopedIntlProvider namespaces={['CPFForecastPage']}>
      <CPFForecastPageClient />
    </ScopedIntlProvider>
  )
}

export default CPFForecast

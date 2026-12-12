import React from 'react'

import { generatePageMetadata } from '../../../lib/pageMetadata'
import ScopedIntlProvider from '../../../i18n/ScopedIntlProvider'
import { getCloudinaryCloudName } from '../../../lib/travel/cloudinary'
import { getTravelSummary } from '../../../lib/travel/queries'
import TravelClient from './TravelClient'

export const revalidate = 300

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  return generatePageMetadata({ params, page: 'travel' })
}

export default async function TravelPage() {
  const { cities, years, isMock } = await getTravelSummary()
  const cloudinaryCloudName = getCloudinaryCloudName()

  return (
    <ScopedIntlProvider namespaces={['TravelPage']}>
      <TravelClient
        cities={cities}
        years={years}
        isMock={isMock}
        cloudinaryCloudName={cloudinaryCloudName}
      />
    </ScopedIntlProvider>
  )
}

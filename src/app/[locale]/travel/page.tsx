import React from 'react'

import { generatePageMetadata } from '../../../lib/pageMetadata'
import ScopedIntlProvider from '../../../i18n/ScopedIntlProvider'
import { getCloudinaryCloudName } from '../../../lib/travel/cloudinary'
import { getTravelMedia } from '../../../lib/travel/queries'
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
  const { items, isMock } = await getTravelMedia()
  const cloudinaryCloudName = getCloudinaryCloudName()

  return (
    <ScopedIntlProvider namespaces={['TravelPage']}>
      <TravelClient
        items={items}
        isMock={isMock}
        cloudinaryCloudName={cloudinaryCloudName}
      />
    </ScopedIntlProvider>
  )
}

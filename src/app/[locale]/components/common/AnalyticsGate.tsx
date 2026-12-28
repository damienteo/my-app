'use client'

import React from 'react'
import { usePathname } from 'next/navigation'
import Script from 'next/script'
import { GoogleAnalytics } from '@next/third-parties/google'
import { isAnalyticsExcludedPath } from '@/lib/gtag'

interface AnalyticsGateProps {
  gaId?: string
  cfBeaconToken?: string
}

/**
 * Renders Google Analytics and Cloudflare Web Analytics only on public routes —
 * skips private/author pages (`/blog/editor`, `/blog/login`, `/transcribe`) so
 * author sessions do not pollute site analytics.
 */
const AnalyticsGate: React.FC<AnalyticsGateProps> = ({
  gaId,
  cfBeaconToken,
}) => {
  const pathname = usePathname()
  if (isAnalyticsExcludedPath(pathname)) {
    return null
  }
  return (
    <>
      {gaId ? <GoogleAnalytics gaId={gaId} /> : null}
      {cfBeaconToken ? (
        <Script
          src="https://static.cloudflareinsights.com/beacon.min.js"
          data-cf-beacon={JSON.stringify({ token: cfBeaconToken })}
          strategy="afterInteractive"
        />
      ) : null}
    </>
  )
}

export default AnalyticsGate

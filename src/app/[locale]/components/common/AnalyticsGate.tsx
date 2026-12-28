'use client'

import React, { useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import Script from 'next/script'
import { GoogleAnalytics } from '@next/third-parties/google'
import { isAnalyticsExcludedPath, isOwnerAnalyticsOptedOut } from '@/lib/gtag'

interface AnalyticsGateProps {
  gaId?: string
  cfBeaconToken?: string
}

const subscribeNoop = () => () => {}
const getShouldTrackSnapshot = () => !isOwnerAnalyticsOptedOut()
const getServerSnapshot = () => false

/**
 * Renders Google Analytics and Cloudflare Web Analytics only for public
 * visitor sessions — skips private/author pages (`/blog/editor`,
 * `/blog/login`, `/transcribe`), signed-in Supabase author sessions, and
 * browsers opted out via `localStorage.setItem('ignore_analytics', '1')`.
 */
const AnalyticsGate: React.FC<AnalyticsGateProps> = ({
  gaId,
  cfBeaconToken,
}) => {
  const pathname = usePathname()
  const shouldTrack = useSyncExternalStore(
    subscribeNoop,
    getShouldTrackSnapshot,
    getServerSnapshot
  )

  if (!shouldTrack || isAnalyticsExcludedPath(pathname)) {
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

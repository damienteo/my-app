'use client'

import React from 'react'
import { usePathname } from 'next/navigation'
import { GoogleAnalytics } from '@next/third-parties/google'
import { isAnalyticsExcludedPath } from '@/lib/gtag'

interface AnalyticsGateProps {
  gaId: string
}

/**
 * Renders Google Analytics only on public routes — skips private/author
 * pages (`/blog/editor`, `/blog/login`, `/transcribe`) so author sessions
 * do not pollute site analytics.
 */
const AnalyticsGate: React.FC<AnalyticsGateProps> = ({ gaId }) => {
  const pathname = usePathname()
  if (isAnalyticsExcludedPath(pathname)) {
    return null
  }
  return <GoogleAnalytics gaId={gaId} />
}

export default AnalyticsGate

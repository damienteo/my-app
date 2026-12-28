'use client'

import React, { useState } from 'react'
import { trackEvent } from '@/lib/gtag'
import { focusRing } from '../../common/classes'

const EMAIL_USER = 'contact.site'
const EMAIL_DOMAIN = 'damienteo.com'

interface CopyEmailButtonProps {
  label: string
  copiedLabel: string
}

const CopyEmailButton: React.FC<CopyEmailButtonProps> = ({
  label,
  copiedLabel,
}) => {
  const [copied, setCopied] = useState(false)

  const handleClick = async () => {
    const address = `${EMAIL_USER}@${EMAIL_DOMAIN}`
    try {
      await navigator.clipboard.writeText(address)
      trackEvent('email_copy')
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      window.location.href = `mailto:${address}`
    }
  }

  return (
    <button
      type="button"
      onClick={() => {
        void handleClick()
      }}
      aria-live="polite"
      className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full bg-raised px-4 py-2 text-sm font-medium text-ink ring-1 ring-raised transition hover:ring-accent sm:min-h-0 ${focusRing}`}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="h-3.5 w-3.5 fill-none stroke-current"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect width="20" height="16" x="2" y="4" rx="2" />
        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
      </svg>
      <span>{copied ? copiedLabel : label}</span>
    </button>
  )
}

export default CopyEmailButton

'use client'

import React, { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Link, useRouter } from '@/src/i18n/navigation'
import { createSupabaseBrowserClient } from '@/src/lib/supabase/client'
import { sanitizeNextPath } from '@/src/lib/supabase/redirect'
import PageContainer from '../layout/PageContainer'
import { blueButton, focusRing, surfaceCard } from '../common/classes'

type LoginStep = 'password' | 'enroll' | 'verify'

export interface MfaLoginFormProps {
  title: string
  subtitle: string
  defaultNext: string
  totpFriendlyName: string
  backLink?: { href: string; label: string }
  idPrefix?: string
  embedded?: boolean
}

function MfaLoginFormInner({
  title,
  subtitle,
  defaultNext,
  totpFriendlyName,
  backLink,
  idPrefix = 'mfa-login',
  embedded = false,
}: MfaLoginFormProps) {
  const t = useTranslations('BlogPage.login')
  const router = useRouter()
  const searchParams = useSearchParams()
  const nextPath = sanitizeNextPath(searchParams.get('next'), defaultNext)

  const [step, setStep] = useState<LoginStep>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [factorId, setFactorId] = useState<string | null>(null)
  const [qrCode, setQrCode] = useState<string | null>(null)
  const [totpSecret, setTotpSecret] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const supabase = createSupabaseBrowserClient()
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (signInError) {
        setError(signInError.message || t('error'))
        return
      }

      const { data: aalData } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
      if (aalData?.currentLevel === 'aal2') {
        router.push(nextPath)
        router.refresh()
        return
      }

      const { data: factorsData, error: factorsError } =
        await supabase.auth.mfa.listFactors()
      if (factorsError) {
        setError(factorsError.message || t('error'))
        return
      }

      const verifiedTotp = factorsData.totp.find((f) => f.status === 'verified')

      if (verifiedTotp) {
        setFactorId(verifiedTotp.id)
        setStep('verify')
        return
      }

      // Remove any stale unverified TOTP factors before enrolling a fresh one
      for (const unverified of factorsData.totp) {
        await supabase.auth.mfa.unenroll({ factorId: unverified.id })
      }

      const { data: enrolled, error: enrollError } =
        await supabase.auth.mfa.enroll({
          factorType: 'totp',
          friendlyName: totpFriendlyName,
        })

      if (enrollError || !enrolled) {
        setError(enrollError?.message || t('error'))
        return
      }

      setFactorId(enrolled.id)
      setQrCode(enrolled.totp.qr_code)
      setTotpSecret(enrolled.totp.secret)
      setStep('enroll')
    } catch (err) {
      setError(err instanceof Error ? err.message : t('error'))
    } finally {
      setLoading(false)
    }
  }

  const handleTotpSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!factorId) return
    setError(null)
    setLoading(true)

    try {
      const supabase = createSupabaseBrowserClient()
      const { data: challenge, error: challengeError } =
        await supabase.auth.mfa.challenge({ factorId })

      if (challengeError || !challenge) {
        setError(challengeError?.message || t('error'))
        return
      }

      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.id,
        code: otp.trim(),
      })

      if (verifyError) {
        setError(verifyError.message || t('error'))
        return
      }

      router.push(nextPath)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('error'))
    } finally {
      setLoading(false)
    }
  }

  const headingText =
    step === 'password'
      ? title
      : step === 'enroll'
        ? t('totpEnrollTitle')
        : t('totpVerifyTitle')

  const card = (
    <>
      {backLink ? (
        <div className="mx-auto mb-4 w-full max-w-md">
          <Link
            href={backLink.href}
            className={`inline-flex min-h-10 items-center gap-1.5 text-sm text-muted transition hover:text-ink sm:min-h-0 ${focusRing}`}
          >
            ← {backLink.label}
          </Link>
        </div>
      ) : null}

      <div
        className={`${surfaceCard} ${embedded ? 'w-full' : 'mx-auto w-full max-w-md'} p-5 sm:p-8`}
      >
        {embedded ? (
          <h2 className="text-xl font-bold text-ink">{headingText}</h2>
        ) : (
          <h1 className="text-2xl font-bold text-ink">{headingText}</h1>
        )}
        <p className="mt-1.5 text-sm text-muted">
          {step === 'password'
            ? subtitle
            : step === 'enroll'
              ? t('totpEnrollSubtitle')
              : t('totpVerifySubtitle')}
        </p>

        {step === 'password' ? (
          <form
            onSubmit={(e) => {
              void handlePasswordSubmit(e)
            }}
            className="mt-6 space-y-4"
          >
            <div>
              <label
                htmlFor={`${idPrefix}-email`}
                className="mb-1 block text-xs font-medium text-muted"
              >
                {t('email')}
              </label>
              <input
                id={`${idPrefix}-email`}
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`min-h-11 w-full rounded-lg border border-raised bg-canvas px-3 py-2 text-base text-ink sm:min-h-0 sm:text-sm ${focusRing}`}
              />
            </div>

            <div>
              <label
                htmlFor={`${idPrefix}-password`}
                className="mb-1 block text-xs font-medium text-muted"
              >
                {t('password')}
              </label>
              <input
                id={`${idPrefix}-password`}
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`min-h-11 w-full rounded-lg border border-raised bg-canvas px-3 py-2 text-base text-ink sm:min-h-0 sm:text-sm ${focusRing}`}
              />
            </div>

            {error ? <p className="text-xs text-down">{error}</p> : null}

            <button
              type="submit"
              disabled={loading}
              className={`min-h-11 w-full rounded-full px-5 py-2.5 text-sm font-medium transition disabled:opacity-60 sm:min-h-0 ${blueButton} ${focusRing}`}
            >
              {loading ? t('signingIn') : t('submit')}
            </button>
          </form>
        ) : (
          <form
            onSubmit={(e) => {
              void handleTotpSubmit(e)
            }}
            className="mt-6 space-y-4"
          >
            {step === 'enroll' && qrCode ? (
              <div className="space-y-3 rounded-xl bg-canvas p-4 text-center ring-1 ring-raised">
                <div className="mx-auto inline-block rounded-lg bg-white p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrCode}
                    alt="Authenticator QR code"
                    className="h-40 w-40"
                  />
                </div>
                {totpSecret ? (
                  <p className="break-all font-mono text-xs text-muted">
                    {t('totpManualSecret')}:{' '}
                    <span className="text-ink">{totpSecret}</span>
                  </p>
                ) : null}
              </div>
            ) : null}

            <div>
              <label
                htmlFor={`${idPrefix}-otp`}
                className="mb-1 block text-xs font-medium text-muted"
              >
                {t('otpLabel')}
              </label>
              <input
                id={`${idPrefix}-otp`}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className={`min-h-11 w-full rounded-lg border border-raised bg-canvas px-3 py-2 font-mono text-base tracking-widest text-ink sm:min-h-0 sm:text-sm ${focusRing}`}
              />
            </div>

            {error ? <p className="text-xs text-down">{error}</p> : null}

            <button
              type="submit"
              disabled={loading}
              className={`min-h-11 w-full rounded-full px-5 py-2.5 text-sm font-medium transition disabled:opacity-60 sm:min-h-0 ${blueButton} ${focusRing}`}
            >
              {loading ? t('verifyingOtp') : t('verifyOtp')}
            </button>

            <button
              type="button"
              onClick={() => {
                setStep('password')
                setOtp('')
                setError(null)
              }}
              className={`text-xs text-muted hover:text-ink ${focusRing}`}
            >
              ← {t('back')}
            </button>
          </form>
        )}
      </div>
    </>
  )

  if (embedded) {
    return card
  }

  return <PageContainer width="prose">{card}</PageContainer>
}

export default function MfaLoginForm(props: MfaLoginFormProps) {
  return (
    <Suspense fallback={null}>
      <MfaLoginFormInner {...props} />
    </Suspense>
  )
}

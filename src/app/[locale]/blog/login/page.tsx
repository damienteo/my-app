'use client'

import React, { useState } from 'react'
import { useTranslations } from 'next-intl'
import { useRouter } from '@/src/i18n/navigation'
import { createSupabaseBrowserClient } from '@/src/lib/supabase/client'
import PageContainer from '../../components/layout/PageContainer'
import {
  blueButton,
  focusRing,
  surfaceCard,
} from '../../components/common/classes'

export default function BlogLoginPage() {
  const t = useTranslations('BlogPage.login')
  const router = useRouter()
  const [step, setStep] = useState<'password' | 'otp'>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setMessage(null)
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

      const { error: otpError } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false },
      })

      if (otpError) {
        setError(otpError.message || t('error'))
        return
      }

      setStep('otp')
    } catch (err) {
      setError(err instanceof Error ? err.message : t('error'))
    } finally {
      setLoading(false)
    }
  }

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setMessage(null)
    setLoading(true)

    try {
      const supabase = createSupabaseBrowserClient()
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email,
        token: otp.trim(),
        type: 'email',
      })

      if (verifyError) {
        setError(verifyError.message || t('error'))
        return
      }

      const res = await fetch('/api/blog/2fa', { method: 'POST' })
      if (!res.ok) {
        setError(t('error'))
        return
      }

      router.push('/blog/editor')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('error'))
    } finally {
      setLoading(false)
    }
  }

  const handleResendOtp = async () => {
    setError(null)
    setMessage(null)
    setLoading(true)
    try {
      const supabase = createSupabaseBrowserClient()
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false },
      })
      if (otpError) {
        setError(otpError.message || t('error'))
        return
      }
      setMessage(t('otpSent'))
    } catch (err) {
      setError(err instanceof Error ? err.message : t('error'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <PageContainer width="prose">
      <div className={`${surfaceCard} mx-auto max-w-md p-6 sm:p-8`}>
        <h1 className="text-2xl font-bold text-ink">
          {step === 'password' ? t('title') : t('otpTitle')}
        </h1>
        <p className="mt-1.5 text-sm text-muted">
          {step === 'password' ? t('subtitle') : t('otpSubtitle', { email })}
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
                htmlFor="blog-login-email"
                className="mb-1 block text-xs font-medium text-muted"
              >
                {t('email')}
              </label>
              <input
                id="blog-login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`w-full rounded-lg border border-raised bg-canvas px-3 py-2 text-sm text-ink ${focusRing}`}
              />
            </div>

            <div>
              <label
                htmlFor="blog-login-password"
                className="mb-1 block text-xs font-medium text-muted"
              >
                {t('password')}
              </label>
              <input
                id="blog-login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`w-full rounded-lg border border-raised bg-canvas px-3 py-2 text-sm text-ink ${focusRing}`}
              />
            </div>

            {error ? <p className="text-xs text-down">{error}</p> : null}

            <button
              type="submit"
              disabled={loading}
              className={`w-full rounded-full px-5 py-2.5 text-sm font-medium transition disabled:opacity-60 ${blueButton} ${focusRing}`}
            >
              {loading ? t('signingIn') : t('submit')}
            </button>
          </form>
        ) : (
          <form
            onSubmit={(e) => {
              void handleOtpSubmit(e)
            }}
            className="mt-6 space-y-4"
          >
            <div>
              <label
                htmlFor="blog-login-otp"
                className="mb-1 block text-xs font-medium text-muted"
              >
                {t('otpLabel')}
              </label>
              <input
                id="blog-login-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className={`w-full rounded-lg border border-raised bg-canvas px-3 py-2 font-mono text-sm tracking-widest text-ink ${focusRing}`}
              />
            </div>

            {error ? <p className="text-xs text-down">{error}</p> : null}
            {message ? <p className="text-xs text-up">{message}</p> : null}

            <button
              type="submit"
              disabled={loading}
              className={`w-full rounded-full px-5 py-2.5 text-sm font-medium transition disabled:opacity-60 ${blueButton} ${focusRing}`}
            >
              {loading ? t('verifyingOtp') : t('verifyOtp')}
            </button>

            <div className="flex items-center justify-between pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setStep('password')
                  setOtp('')
                  setError(null)
                  setMessage(null)
                }}
                className={`text-muted hover:text-ink ${focusRing}`}
              >
                ← {t('back')}
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  void handleResendOtp()
                }}
                className={`text-accent-text hover:underline disabled:opacity-50 ${focusRing}`}
              >
                {t('resendOtp')}
              </button>
            </div>
          </form>
        )}
      </div>
    </PageContainer>
  )
}

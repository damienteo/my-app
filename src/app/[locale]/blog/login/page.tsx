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
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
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

      router.push('/blog/editor')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('error'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <PageContainer width="prose">
      <div className={`${surfaceCard} mx-auto max-w-md p-6 sm:p-8`}>
        <h1 className="text-2xl font-bold text-ink">{t('title')}</h1>
        <p className="mt-1.5 text-sm text-muted">{t('subtitle')}</p>

        <form
          onSubmit={(e) => {
            void handleSubmit(e)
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
      </div>
    </PageContainer>
  )
}

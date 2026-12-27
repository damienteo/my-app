import React from 'react'
import Image from 'next/image'
import { getTranslations } from 'next-intl/server'
import PageContainer from '../../components/layout/PageContainer'
import { surfaceCard } from '../../components/common/classes'
import MfaLoginForm from '../../components/auth/MfaLoginForm'

const FEATURE_KEYS = ['capture', 'cards', 'study', 'sync'] as const

export default async function TranscribeLoginPage() {
  const t = await getTranslations('TranscribePage.login')

  return (
    <PageContainer className="text-left">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <section
          aria-labelledby="transcribe-preview-title"
          className={`${surfaceCard} space-y-5 p-5 sm:p-7 lg:col-span-7`}
        >
          <div>
            <span className="inline-flex items-center rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-medium text-accent-text ring-1 ring-accent/30">
              {t('preview.badge')}
            </span>
            <h1
              id="transcribe-preview-title"
              className="mt-3 text-2xl font-bold tracking-tight text-ink sm:text-3xl"
            >
              {t('preview.title')}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted sm:text-base">
              {t('preview.description')}
            </p>
          </div>

          <div className="rounded-xl border border-raised bg-canvas/80 p-4 sm:p-5">
            <Image
              src="/live-transcriber.jpg"
              alt={t('preview.imageAlt')}
              width={544}
              height={1024}
              preload
              sizes="(min-width: 640px) 300px, 80vw"
              className="mx-auto h-auto w-full max-w-[300px] rounded-xl ring-1 ring-raised"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {FEATURE_KEYS.map((key) => (
              <div
                key={key}
                className="rounded-xl bg-canvas/70 p-3.5 ring-1 ring-raised"
              >
                <h2 className="text-sm font-semibold text-ink">
                  {t(`preview.features.${key}.title`)}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  {t(`preview.features.${key}.body`)}
                </p>
              </div>
            ))}
          </div>
        </section>

        <div className="order-first mx-auto w-full max-w-md lg:order-none lg:col-span-5 lg:max-w-none">
          <MfaLoginForm
            embedded
            title={t('title')}
            subtitle={t('subtitle')}
            defaultNext="/transcribe"
            totpFriendlyName="Japanese Live Practice"
            idPrefix="transcribe-login"
          />
        </div>
      </div>
    </PageContainer>
  )
}

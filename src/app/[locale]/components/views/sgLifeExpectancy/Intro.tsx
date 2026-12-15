'use client'

import React from 'react'
import { useTranslations } from 'next-intl'

import { Header, Paragraph } from '../../common'
import { surfaceCard } from '../../common/classes'

const Intro: React.FunctionComponent = () => {
  const t = useTranslations('SgLifeExpectancyPage.intro')

  return (
    <div className="text-left">
      <Header text={t('title')} className="mb-3" />
      <Paragraph className="mb-4 max-w-3xl text-sm leading-relaxed text-gray-300 sm:text-base">
        {t('subtitle')}
      </Paragraph>

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className={`${surfaceCard} p-4`}>
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
            {t('statOverallLabel')}
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-accent-text">
            83.9{' '}
            <span className="text-xs font-normal text-muted">{t('yrs')}</span>
          </p>
          <p className="mt-0.5 text-xs text-muted">{t('statOverallSub')}</p>
        </div>
        <div className={`${surfaceCard} p-4`}>
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
            {t('statMaleLabel')}
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink">
            81.8{' '}
            <span className="text-xs font-normal text-muted">{t('yrs')}</span>
          </p>
          <p className="mt-0.5 text-xs text-muted">{t('statMaleSub')}</p>
        </div>
        <div className={`${surfaceCard} p-4`}>
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
            {t('statFemaleLabel')}
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink">
            86.0{' '}
            <span className="text-xs font-normal text-muted">{t('yrs')}</span>
          </p>
          <p className="mt-0.5 text-xs text-muted">{t('statFemaleSub')}</p>
        </div>
      </div>

      <p className="text-xs leading-relaxed text-muted">{t('disclaimer')}</p>
    </div>
  )
}

export default Intro

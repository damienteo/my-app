import React from 'react'
import { useTranslations } from 'next-intl'
import { Header, InfoPopup, Paragraph } from '../../common'

const Intro: React.FunctionComponent = () => {
  const t = useTranslations('NenkinForecastPage.intro')

  return (
    <div>
      <div className="flex">
        <Header text={t('title')} className="mb-2 mr-1" />{' '}
        <InfoPopup title={t('disclaimer.title')}>
          <Paragraph className="mb-6 text-gray-300">
            {t('disclaimer.notAdvice')}
          </Paragraph>
          <Paragraph className="mb-6 text-gray-300">
            {t('disclaimer.assumptions')}
          </Paragraph>
          <Paragraph className="mb-6 text-gray-300">
            {t('disclaimer.nenkinNet')}
          </Paragraph>
        </InfoPopup>
      </div>
      <Paragraph className="max-w-2xl text-gray-300">{t('subtitle')}</Paragraph>

      <div className="mt-4 grid grid-cols-1 gap-3 text-left sm:grid-cols-2">
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-4 py-3 text-xs leading-relaxed text-gray-300 sm:text-sm">
          <p className="font-semibold text-emerald-300">
            {t('overview.kokuminTitle')}
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            <li>{t('overview.kokuminWho')}</li>
            <li>{t('overview.kokuminPay')}</li>
            <li>{t('overview.kokuminReq')}</li>
          </ul>
        </div>

        <div className="rounded-xl border border-blue-500/25 bg-blue-500/5 px-4 py-3 text-xs leading-relaxed text-gray-300 sm:text-sm">
          <p className="font-semibold text-blue-300">
            {t('overview.koseiTitle')}
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            <li>{t('overview.koseiWho')}</li>
            <li>{t('overview.koseiPay')}</li>
            <li>{t('overview.koseiReq')}</li>
          </ul>
        </div>
      </div>
    </div>
  )
}

export default Intro

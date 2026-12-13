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
    </div>
  )
}

export default Intro

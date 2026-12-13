import React from 'react'
import { useTranslations } from 'next-intl'
import { ExternalLink, Header, InfoPopup, Paragraph } from '../../common'

const Intro: React.FunctionComponent = () => {
  const t = useTranslations('JapanTaxPage.intro')

  return (
    <div>
      <div className="flex">
        <Header text={t('title')} className="mb-2 mr-1" />{' '}
        <InfoPopup title={t('disclaimer.title')}>
          <Paragraph className="mb-6 text-gray-300">
            {t('disclaimer.notTaxAdvice')}
          </Paragraph>
          <Paragraph className="mb-6 text-gray-300">
            {t('disclaimer.assumptions')}
          </Paragraph>
          <Paragraph className="mb-6 text-gray-300">
            {t('disclaimer.furusatoNote')}
          </Paragraph>
        </InfoPopup>
      </div>

      <div className="mt-2 rounded-xl border border-blue-500/25 bg-blue-500/5 px-4 py-3 text-left text-xs leading-relaxed text-gray-300 sm:text-sm">
        <p className="font-semibold text-blue-300">{t('changes2027.title')}</p>
        <ul className="mt-1.5 list-disc space-y-1 pl-4">
          <li>
            {t('changes2027.furusatoCap')}{' '}
            <ExternalLink
              url="https://www.soumu.go.jp/main_sosiki/jichi_zeisei/czaisei/czaisei_seido/furusato/mechanism/deduction.html"
              label={t('changes2027.micSource')}
            />
          </li>
          <li>
            {t('changes2027.micRule')}{' '}
            <ExternalLink
              url="https://www.soumu.go.jp/main_sosiki/jichi_zeisei/czaisei/czaisei_seido/furusato/topics/index.html"
              label={t('changes2027.micTopicsSource')}
            />
          </li>
          <li>
            {t('changes2027.deductionsShift')}{' '}
            <ExternalLink
              url="https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1199.htm"
              label={t('changes2027.ntaBasicSource')}
            />
            {' · '}
            <ExternalLink
              url="https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/nenkin/nenkin/kyoshutsu/ideco.html"
              label={t('changes2027.mhlwIdecoSource')}
            />
            {' · '}
            <ExternalLink
              url="https://www.nenkin.go.jp/service/kounen/hokenryo/ryogaku/ryogakuhyo/index.html"
              label={t('changes2027.nenkinSource')}
            />
          </li>
          <li>
            {t('changes2027.defenseSurtax')}{' '}
            <ExternalLink
              url="https://www.mof.go.jp/tax_policy/tax_reform/outline/index.html"
              label={t('changes2027.mofReformSource')}
            />
          </li>
        </ul>
      </div>
    </div>
  )
}

export default Intro

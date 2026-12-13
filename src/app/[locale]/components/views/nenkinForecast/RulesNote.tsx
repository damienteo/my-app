import React from 'react'
import { useTranslations } from 'next-intl'

import { ExternalLink, InfoPopup } from '../../common'
import { surfaceCard } from '../../common/classes'

const labelClass = 'text-[11px] font-medium uppercase tracking-wider text-muted'

const RulesNote: React.FunctionComponent = () => {
  const t = useTranslations('NenkinForecastPage.rules')

  return (
    <details className={`group mb-6 text-left text-gray-300 ${surfaceCard}`}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-4 sm:p-5">
        <div>
          <p className={labelClass}>{t('headingLabel')}</p>
          <p className="mt-1 text-sm font-medium text-ink">{t('intro')}</p>
        </div>
        <span
          className="shrink-0 rounded-lg bg-raised px-2.5 py-1 font-mono text-xs text-muted transition group-open:rotate-180"
          aria-hidden="true"
        >
          ▾
        </span>
      </summary>

      <div className="border-t border-raised px-4 pb-5 pt-4 sm:px-5">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <div className="flex items-center gap-1">
              <h2 className={labelClass}>{t('tier1Label')}</h2>
              <InfoPopup title={t('sources.title')}>
                <ul className="m-0 list-disc space-y-2 pl-5 text-sm text-gray-300">
                  <li>
                    <ExternalLink
                      url="https://www.nenkin.go.jp/service/jukyu/seido/roureinenkin/jukyu-yoken/20150401-01.html"
                      label={t('sources.kokumin')}
                    />
                  </li>
                  <li>
                    <ExternalLink
                      url="https://www.nenkin.go.jp/n_net/"
                      label={t('sources.nenkinNet')}
                    />
                  </li>
                </ul>
              </InfoPopup>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed">{t('tier1Body')}</p>
          </div>

          <div>
            <div className="flex items-center gap-1">
              <h2 className={labelClass}>{t('tier2Label')}</h2>
              <InfoPopup title={t('sources.title')}>
                <ul className="m-0 list-disc space-y-2 pl-5 text-sm text-gray-300">
                  <li>
                    <ExternalLink
                      url="https://www.nenkin.go.jp/service/jukyu/seido/roureinenkin/jukyu-yoken/20150401-02.html"
                      label={t('sources.kosei')}
                    />
                  </li>
                  <li>
                    <ExternalLink
                      url="https://www.nenkin.go.jp/service/kounen/hokenryo/ryogaku/ryogakuhyo/index.html"
                      label={t('sources.remunerationTable')}
                    />
                  </li>
                </ul>
              </InfoPopup>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed">{t('tier2Body')}</p>
          </div>
        </div>

        <div className="mt-5">
          <h2 className={labelClass}>{t('claimingLabel')}</h2>
          <p className="mt-1.5 text-sm leading-relaxed">{t('claimingBody')}</p>
        </div>

        <div className="mt-5 border-t border-raised pt-4">
          <div className="flex items-center gap-1">
            <h2 className={labelClass}>{t('reformsLabel')}</h2>
            <InfoPopup title={t('sources.title')}>
              <p className="m-0 text-sm text-gray-300">
                <ExternalLink
                  url="https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/0000147284_00017.html"
                  label={t('sources.mhlwReform2025')}
                />
              </p>
            </InfoPopup>
          </div>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-relaxed">
            <li>{t('reformsCapStepUp')}</li>
            <li>{t('reformsWorkingLimit')}</li>
            <li>{t('reformsPartTime')}</li>
            <li>{t('reformsFutureReview')}</li>
          </ul>
        </div>

        <div className="mt-5 border-t border-raised pt-4">
          <h2 className={labelClass}>{t('notModelledLabel')}</h2>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-relaxed">
            <li>{t('notModelledMacro')}</li>
            <li>{t('notModelledTaxes')}</li>
            <li>{t('notModelledSpecial')}</li>
          </ul>
        </div>
      </div>
    </details>
  )
}

export default RulesNote

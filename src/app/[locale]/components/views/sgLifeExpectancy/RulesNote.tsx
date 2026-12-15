'use client'

import React from 'react'
import { useTranslations } from 'next-intl'

import { focusRing, surfaceCard } from '../../common/classes'

const SINGSTAT_M810501_URL =
  'https://tablebuilder.singstat.gov.sg/table/TS/M810501'
const SINGSTAT_M810141_URL =
  'https://tablebuilder.singstat.gov.sg/table/TS/M810141'
const DATAGOV_URL =
  'https://data.gov.sg/datasets/d_634194a40f36e5bc11a942ab0164fa9d/view'

const RulesNote: React.FunctionComponent = () => {
  const t = useTranslations('SgLifeExpectancyPage.rules')

  return (
    <details className={`mb-6 text-left ${surfaceCard}`}>
      <summary
        className={`flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-3.5 text-sm font-medium text-ink transition hover:text-accent-text ${focusRing}`}
      >
        <span>
          <span className="text-ink">{t('summaryTitle')}</span>
          <span className="ml-2 hidden text-xs font-normal text-muted sm:inline">
            {t('summarySubtitle')}
          </span>
        </span>
        <span className="font-mono text-xs text-muted">{t('toggle')}</span>
      </summary>

      <div className="space-y-4 border-t border-raised px-5 py-4 text-xs leading-relaxed text-gray-300">
        <div>
          <p className="font-semibold text-ink">{t('periodTableTitle')}</p>
          <p className="mt-1 text-muted">{t('periodTableBody')}</p>
        </div>
        <div>
          <p className="font-semibold text-ink">{t('lifestyleTitle')}</p>
          <p className="mt-1 text-muted">{t('lifestyleBody')}</p>
        </div>
        <div>
          <p className="font-semibold text-ink">{t('haleTitle')}</p>
          <p className="mt-1 text-muted">{t('haleBody')}</p>
        </div>

        <div className="border-t border-raised pt-3">
          <p className="mb-1.5 font-semibold text-ink">{t('sourcesTitle')}</p>
          <ul className="list-disc space-y-1 pl-4 text-muted">
            <li>
              <a
                href={SINGSTAT_M810501_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent-text underline-offset-2 hover:underline"
              >
                {t('sourceM810501')}
              </a>
            </li>
            <li>
              <a
                href={SINGSTAT_M810141_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent-text underline-offset-2 hover:underline"
              >
                {t('sourceM810141')}
              </a>
            </li>
            <li>
              <a
                href={DATAGOV_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent-text underline-offset-2 hover:underline"
              >
                {t('sourceDataGov')}
              </a>
            </li>
          </ul>
        </div>
      </div>
    </details>
  )
}

export default RulesNote

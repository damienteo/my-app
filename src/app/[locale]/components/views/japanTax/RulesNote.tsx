import React from 'react'
import { useTranslations } from 'next-intl'

import { surfaceCard } from '../../common/classes'

const labelClass = 'text-[11px] font-medium uppercase tracking-wider text-muted'

const BRACKET_ROWS = [
  { key: 'b1', rate: '5%', deduction: '¥0' },
  { key: 'b2', rate: '10%', deduction: '¥97,500' },
  { key: 'b3', rate: '20%', deduction: '¥427,500' },
  { key: 'b4', rate: '23%', deduction: '¥636,000' },
  { key: 'b5', rate: '33%', deduction: '¥1,536,000' },
  { key: 'b6', rate: '40%', deduction: '¥2,796,000' },
  { key: 'b7', rate: '45%', deduction: '¥4,796,000' },
] as const

const RulesNote: React.FunctionComponent = () => {
  const t = useTranslations('JapanTaxPage.rules')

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
            <h2 className={labelClass}>{t('socialLabel')}</h2>
            <p className="mt-1.5 text-sm leading-relaxed">{t('socialBody')}</p>
          </div>
          <div>
            <h2 className={labelClass}>{t('furusatoLabel')}</h2>
            <p className="mt-1.5 text-sm leading-relaxed">
              {t('furusatoBody')}
            </p>
          </div>
        </div>

        <div className="mt-5">
          <h2 className={labelClass}>{t('bracketsLabel')}</h2>
          <p className="mt-1.5 text-sm leading-relaxed">{t('bracketsLead')}</p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[18rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-raised text-[11px] uppercase tracking-wider text-muted">
                  <th scope="col" className="py-2 pr-3 font-medium">
                    {t('taxableIncome')}
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    {t('taxRate')}
                  </th>
                  <th scope="col" className="py-2 font-medium">
                    {t('deduction')}
                  </th>
                </tr>
              </thead>
              <tbody className="font-mono tabular-nums text-ink">
                {BRACKET_ROWS.map((row) => (
                  <tr key={row.key} className="border-b border-raised/70">
                    <th
                      scope="row"
                      className="py-2 pr-3 text-left font-medium text-gray-300"
                    >
                      {t(`brackets.${row.key}`)}
                    </th>
                    <td className="py-2 pr-3 whitespace-nowrap">{row.rate}</td>
                    <td className="py-2 whitespace-nowrap">{row.deduction}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-5 border-t border-raised pt-4">
          <h2 className={labelClass}>{t('notModelledLabel')}</h2>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-relaxed">
            <li>{t('notModelledMortgage')}</li>
            <li>{t('notModelledPrefecture')}</li>
          </ul>
        </div>
      </div>
    </details>
  )
}

export default RulesNote

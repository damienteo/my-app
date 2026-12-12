import React, { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'

import { blueButton } from '../../../common/classes'
import { formatCurrency } from '../../../../../../../utils/utils'
import {
  Entry,
  GroupsType,
  SalaryRecord,
} from '../../../../../../../utils/cpf/types'

interface HistoryTableProps {
  data: Entry[]
  groupByYear: boolean
  salaryData: SalaryRecord[]
}

const sortEntryByYear = (myArray: Entry[]) => {
  const entriesSortedByYear = myArray.reduce((groups, entry) => {
    const splitString = entry.date.split(' ')
    const year = splitString[1]

    if (!groups[year]) groups[year] = []

    groups[year].push(entry)

    return groups
  }, {} as GroupsType)

  return entriesSortedByYear
}

const chunkArray = (myArray: Entry[], groupByYear: boolean, chunkSize = 15) => {
  if (groupByYear) {
    const entriesSortedByYear = sortEntryByYear(myArray)
    const history = Object.values(entriesSortedByYear)
    const groups = Object.keys(entriesSortedByYear)

    return { history, groups }
  } else {
    const arrayLength = myArray.length
    const tempArray = []

    for (let index = 0; index < arrayLength; index += chunkSize) {
      const myChunk = myArray.slice(index, index + chunkSize)
      tempArray.push(myChunk)
    }

    return { history: tempArray, groups: undefined }
  }
}

const HistoryTable: React.FunctionComponent<HistoryTableProps> = (props) => {
  const t = useTranslations('CPFForecastPage.results.historyTable')
  const { data = [], groupByYear = false, salaryData = [] } = props
  const [page, setPage] = useState(0)

  const { history, groups = [] } = useMemo(
    () => chunkArray(data, groupByYear),
    [data, groupByYear]
  )

  const seePrevHistory = () => {
    setPage(page - 1)
  }

  const seeNextHistory = () => {
    setPage(page + 1)
  }

  const renderButtons = () => {
    return (
      <div className="flex justify-center items-center gap-3 my-4">
        <button
          onClick={seePrevHistory}
          disabled={page === 0}
          className={`flex items-center justify-center w-10 h-10 rounded-full transition-all ${
            page === 0
              ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
              : blueButton
          }`}
          aria-label="Previous page"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 19l-7-7 7-7"
            />
          </svg>
        </button>
        <button
          onClick={seeNextHistory}
          disabled={page === history.length - 1}
          className={`flex items-center justify-center w-10 h-10 rounded-full transition-all ${
            page === history.length - 1
              ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
              : blueButton
          }`}
          aria-label="Next page"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5l7 7-7 7"
            />
          </svg>
        </button>
      </div>
    )
  }

  const renderGroupButtons = () => {
    return (
      <div className="my-4 flex flex-nowrap gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:justify-center sm:gap-2 sm:overflow-visible sm:pb-0">
        {groups.map((group, index) => (
          <button
            key={group}
            onClick={() => setPage(index)}
            className={`min-h-11 shrink-0 rounded-full px-3.5 py-2 text-sm font-medium text-white transition-all sm:min-h-0 ${
              page === index
                ? `${blueButton} shadow-lg`
                : 'bg-gray-700 hover:bg-gray-600'
            }`}
          >
            {group}
          </button>
        ))}
      </div>
    )
  }

  const renderSalaryInfo = (salaryData: SalaryRecord) => {
    const { year, amount, age } = salaryData
    return (
      <p className="text-center text-gray-300 my-4">
        {t('salaryInfo', { year, amount: formatCurrency(amount), age })}
      </p>
    )
  }

  return (
    <>
      {renderButtons()}

      {groups.length > 0 && renderGroupButtons()}

      {Boolean(salaryData[page]) && renderSalaryInfo(salaryData[page])}

      <div className="-mx-2 overflow-x-auto px-2 sm:mx-0 sm:px-0">
        <table className="min-w-full border border-gray-700 bg-gray-800 text-xs sm:text-sm">
          <thead>
            <tr>
              <th className="whitespace-nowrap border-b border-gray-700 px-3 py-3 text-left text-gray-200 sm:px-4">
                {t('date')}
              </th>
              <th className="whitespace-nowrap border-b border-gray-700 px-3 py-3 text-left text-gray-200 sm:px-4">
                {t('category')}
              </th>
              <th className="whitespace-nowrap border-b border-gray-700 px-3 py-3 text-right text-gray-200 sm:px-4">
                {t('ordinaryAccount')}
              </th>
              <th className="whitespace-nowrap border-b border-gray-700 px-3 py-3 text-right text-gray-200 sm:px-4">
                {t('specialAccount')}
              </th>
              <th className="whitespace-nowrap border-b border-gray-700 px-3 py-3 text-right text-gray-200 sm:px-4">
                {t('mediSaveAccount')}
              </th>
              {data[1]?.retirementAccount !== undefined && (
                <th className="whitespace-nowrap border-b border-gray-700 px-3 py-3 text-right text-gray-200 sm:px-4">
                  {t('retirementAccount')}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {history[page]?.map((row, index) => (
              <tr key={index + row.date} className="hover:bg-gray-700">
                <td className="whitespace-nowrap border-b border-gray-700 px-3 py-3 text-gray-300 sm:px-4">
                  {row.date}
                </td>
                <td className="whitespace-nowrap border-b border-gray-700 px-3 py-3 text-gray-300 sm:px-4">
                  {row.category}
                </td>
                <td className="whitespace-nowrap border-b border-gray-700 px-3 py-3 text-right font-mono tabular-nums text-gray-300 sm:px-4">
                  {formatCurrency(row.ordinaryAccount)}
                </td>
                <td className="whitespace-nowrap border-b border-gray-700 px-3 py-3 text-right font-mono tabular-nums text-gray-300 sm:px-4">
                  {formatCurrency(row.specialAccount)}
                </td>
                <td className="whitespace-nowrap border-b border-gray-700 px-3 py-3 text-right font-mono tabular-nums text-gray-300 sm:px-4">
                  {formatCurrency(row.mediSaveAccount ?? 0)}
                </td>
                {row.retirementAccount !== undefined && (
                  <td className="whitespace-nowrap border-b border-gray-700 px-3 py-3 text-right font-mono tabular-nums text-gray-300 sm:px-4">
                    {formatCurrency(row.retirementAccount)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {groups.length > 0 && renderGroupButtons()}

      {renderButtons()}
    </>
  )
}

export default HistoryTable

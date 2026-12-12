'use client'

import React, { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import PageContainer from '../components/layout/PageContainer'
import UserInput from '../components/views/cpfForecast/UserInput'
import Intro from '../components/views/cpfForecast/Intro'
import RulesNote from '../components/views/cpfForecast/RulesNote'
import { FutureValues } from '@/utils/cpf/types'

const Results = dynamic(
  () => import('../components/views/cpfForecast/Results'),
  {
    loading: () => (
      <div className="min-h-[320px] animate-pulse rounded-2xl bg-surface ring-1 ring-raised motion-reduce:animate-none" />
    ),
  }
)

const CPFForecastPageClient = () => {
  const [isCalculating, setCalculating] = useState<boolean>(false)
  const resultsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isCalculating || window.innerWidth >= 1024) return
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [isCalculating])

  const [futureValues, setFutureValues] = useState<FutureValues>({
    monthsTillWithdrawal: 0,
    ordinaryAccount: 0,
    specialAccount: 0,
    mediSaveAccount: 0,
    retirementAccount: 0,
    ordinaryAccountAtWithdrawalAge: 0,
    specialAccountAtWithdrawalAge: 0,
    mediSaveAccountAtWithdrawalAge: 0,
    cohortYear: 0,
    fullRetirementSum: 0,
    history: [],
    historyAfterWithdrawalAge: [],
    monthlySalary: 0,
    salaryHistory: [],
    salaryHistoryAfterWithdrawalAge: [],
  })

  return (
    <PageContainer>
      <div className="mb-6">
        <Intro />
      </div>

      <RulesNote />

      <div
        className={
          isCalculating
            ? 'grid grid-cols-1 items-start gap-6 lg:grid-cols-12'
            : undefined
        }
      >
        <div
          className={
            isCalculating ? 'lg:sticky lg:top-20 lg:col-span-5' : undefined
          }
        >
          <UserInput
            setCalculating={setCalculating}
            setFutureValues={setFutureValues}
          />
        </div>
        {isCalculating ? (
          <div
            ref={resultsRef}
            className="scroll-mt-20 space-y-6 lg:col-span-7"
          >
            <Results futureValues={futureValues} />
          </div>
        ) : null}
      </div>
    </PageContainer>
  )
}

export default CPFForecastPageClient

'use client'

import React, { useRef, useState } from 'react'

import PageContainer from '../components/layout/PageContainer'
import Intro from '../components/views/nenkinForecast/Intro'
import RulesNote from '../components/views/nenkinForecast/RulesNote'
import UserInput from '../components/views/nenkinForecast/UserInput'
import Results from '../components/views/nenkinForecast/Results'
import {
  calculateNenkinForecast,
  type NenkinResult,
} from '@/utils/nenkin/calculator'

const DEFAULT_NENKIN_RESULT = calculateNenkinForecast({
  currentAge: 32,
  retirementAge: 65,
  pastKokuminOnlyMonths: 0,
  pastKoseiMonths: 36,
  pastAvgAnnualSalary: 7_000_000,
  futureEnrollment: 'kosei',
  futureAnnualSalary: 8_000_000,
  annualSalaryGrowthPct: 0,
  claimingAge: 65,
})

const NenkinForecastPageClient: React.FunctionComponent = () => {
  const [result, setResult] = useState<NenkinResult>(DEFAULT_NENKIN_RESULT)
  const [claimingAge, setClaimingAge] = useState<number>(65)
  const resultsRef = useRef<HTMLDivElement>(null)

  const handleCalculate = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <PageContainer>
      <div className="mb-6">
        <Intro />
      </div>

      <RulesNote />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="lg:sticky lg:top-20 lg:col-span-5">
          <UserInput
            setResult={setResult}
            onCalculate={handleCalculate}
            claimingAge={claimingAge}
            setClaimingAge={setClaimingAge}
          />
        </div>
        <div ref={resultsRef} className="scroll-mt-20 space-y-6 lg:col-span-7">
          <Results result={result} onSelectClaimingAge={setClaimingAge} />
        </div>
      </div>
    </PageContainer>
  )
}

export default NenkinForecastPageClient

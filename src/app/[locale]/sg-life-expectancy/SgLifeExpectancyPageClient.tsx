'use client'

import React, { useState } from 'react'

import PageContainer from '../components/layout/PageContainer'
import Intro from '../components/views/sgLifeExpectancy/Intro'
import RulesNote from '../components/views/sgLifeExpectancy/RulesNote'
import UserInput from '../components/views/sgLifeExpectancy/UserInput'
import Results from '../components/views/sgLifeExpectancy/Results'
import {
  calculateSgLifeExpectancy,
  type SgLifeExpectancyResult,
} from '@/utils/sgLifeExpectancy/calculator'

const DEFAULT_RESULT = calculateSgLifeExpectancy({
  currentAge: 32,
  sex: 'male',
  useLifestyleModifiers: false,
  smoking: 'never',
  exercise: 'moderate',
  bmi: 'normal',
  hasHypertension: false,
  hasDiabetes: false,
  includeLongevityTrend: false,
})

const SgLifeExpectancyPageClient: React.FunctionComponent = () => {
  const [result, setResult] = useState<SgLifeExpectancyResult>(DEFAULT_RESULT)

  return (
    <PageContainer>
      <div className="mb-6">
        <Intro />
      </div>

      <RulesNote />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="lg:sticky lg:top-20 lg:col-span-5">
          <UserInput setResult={setResult} />
        </div>
        <div className="space-y-6 lg:col-span-7">
          <Results result={result} />
        </div>
      </div>
    </PageContainer>
  )
}

export default SgLifeExpectancyPageClient

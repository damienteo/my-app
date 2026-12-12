'use client'

import React, { useEffect, useRef, useState } from 'react'
import PageContainer from '../components/layout/PageContainer'
import Intro from '../components/views/japanTax/Intro'
import RulesNote from '../components/views/japanTax/RulesNote'
import UserInput from '../components/views/japanTax/UserInput'
import Results from '../components/views/japanTax/Results'
import {
  calculateJapanTax,
  type JapanTaxResult,
} from '@/utils/japanTax/calculator'

const DEFAULT_JAPAN_TAX_RESULT = calculateJapanTax({
  annualGrossSalary: 8_000_000,
  annualBonus: 0,
  isFirstYearInJapan: false,
  isAge40OrOlder: false,
  hasSpouseDeduction: false,
  dependentsCount: 0,
  annualIdeco: 0,
})

const JapanTaxPageClient = () => {
  const [isCalculating, setCalculating] = useState<boolean>(true)
  const [result, setResult] = useState<JapanTaxResult | null>(
    DEFAULT_JAPAN_TAX_RESULT
  )
  const resultsRef = useRef<HTMLDivElement>(null)
  const isInitialRenderRef = useRef<boolean>(true)

  useEffect(() => {
    if (isInitialRenderRef.current) {
      isInitialRenderRef.current = false
      return
    }
    if (!isCalculating || window.innerWidth >= 1024) return
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [isCalculating, result])

  return (
    <PageContainer>
      <div className="mb-6">
        <Intro />
      </div>

      <RulesNote />

      {isCalculating && result ? (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="lg:sticky lg:top-20 lg:col-span-5">
            <UserInput setCalculating={setCalculating} setResult={setResult} />
          </div>
          <div
            ref={resultsRef}
            className="scroll-mt-20 space-y-6 lg:col-span-7"
          >
            <Results result={result} />
          </div>
        </div>
      ) : (
        <UserInput setCalculating={setCalculating} setResult={setResult} />
      )}
    </PageContainer>
  )
}

export default JapanTaxPageClient

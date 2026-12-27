import React, { useEffect, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import dayjs, { Dayjs } from 'dayjs'
import { CurrencyInput, ExternalLink, InfoPopup, Section } from '../../common'
import { blueButton, surfaceCard } from '../../common/classes'
import {
  calculateFutureValues,
  roundTo2Dec,
} from '../../../../../../utils/cpf/cpfForecast'
import {
  ErrorValues,
  Values,
  AccountValues,
  FutureValues,
} from '../../../../../../utils/cpf/types'
import { cpfAccounts, withdrawalAge } from '../../../../../../constants'
import * as gtag from '../../../../../../lib/gtag'

interface UserInputProps {
  setCalculating: (isCalculating: boolean) => void
  setFutureValues: (values: FutureValues) => void
}

const CPF_STORAGE_KEY = 'cpf-forecast-inputs-v1'

const minDate = dayjs().subtract(withdrawalAge, 'y')
const maxDate = dayjs().subtract(16, 'y')

const fieldLabel = 'mb-1 block text-sm font-medium text-gray-300'

const instructionClass = 'mb-4 text-left text-sm leading-relaxed text-gray-300'

const fieldClass =
  'block min-h-11 w-full rounded-md border border-gray-600 bg-gray-800 px-3 py-2 text-base text-gray-200 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 sm:min-h-0 sm:text-sm'

const inputClass = `${fieldClass} font-mono tabular-nums`

const UserInput: React.FunctionComponent<UserInputProps> = (props) => {
  const t = useTranslations('CPFForecastPage.userInput')
  const locale = useLocale()
  const { setFutureValues, setCalculating } = props
  const monthLocale = locale === 'jp' ? 'ja' : 'en'
  const monthNames = Array.from({ length: 12 }, (_, index) =>
    new Date(2026, index, 1).toLocaleString(monthLocale, { month: 'long' })
  )

  const [values, setValues] = useState<Values>({
    ordinaryAccount: '0',
    specialAccount: '0',
    mediSaveAccount: '0',
    monthlySalary: '0',
    monthsOfBonus: '0',
    bonusMonth: '0',
    salaryIncreaseRate: '0',
    housingLumpSum: '0',
    housingMonthlyPayment: '0',
    housingLoanTenure: '0',
  })
  const [selectedDate, handleDateChange] = useState<Dayjs | null>(maxDate)
  const [housingLumpSumDate, handleHousingLumpSumDateChange] =
    useState<Dayjs>(dayjs())
  const [housingLoanDate, handleHousingLoanDateChange] =
    useState<Dayjs>(dayjs())
  const [specialAccountOnly, setSpecialAccountOnly] = useState<boolean>(false)
  const [errors, setErrors] = useState<ErrorValues>({})
  const [snackbarOpen, setSnackbarOpen] = useState<boolean>(false)
  const hasLoadedStorage = useRef(false)

  useEffect(() => {
    let cancelled = false

    void Promise.resolve().then(() => {
      if (cancelled) return
      try {
        const raw = window.sessionStorage.getItem(CPF_STORAGE_KEY)
        if (raw) {
          const parsed = JSON.parse(raw) as {
            values?: Record<string, unknown>
            selectedDate?: string | null
            housingLumpSumDate?: string
            housingLoanDate?: string
            specialAccountOnly?: boolean
          }
          if (parsed.values && typeof parsed.values === 'object') {
            const savedValues = parsed.values
            setValues((prev) => {
              const merged: Values = { ...prev }
              for (const key of Object.keys(prev)) {
                const candidate = savedValues[key]
                if (typeof candidate === 'string') {
                  merged[key] = candidate
                }
              }
              return merged
            })
          }
          if (parsed.selectedDate) {
            const parsedDob = dayjs(parsed.selectedDate)
            if (parsedDob.isValid()) handleDateChange(parsedDob)
          }
          if (parsed.housingLumpSumDate) {
            const parsedLump = dayjs(parsed.housingLumpSumDate)
            if (parsedLump.isValid()) handleHousingLumpSumDateChange(parsedLump)
          }
          if (parsed.housingLoanDate) {
            const parsedLoan = dayjs(parsed.housingLoanDate)
            if (parsedLoan.isValid()) handleHousingLoanDateChange(parsedLoan)
          }
          if (typeof parsed.specialAccountOnly === 'boolean') {
            setSpecialAccountOnly(parsed.specialAccountOnly)
          }
        }
      } catch {
        // Ignore invalid or inaccessible sessionStorage
      } finally {
        hasLoadedStorage.current = true
      }
    })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!hasLoadedStorage.current) return
    try {
      window.sessionStorage.setItem(
        CPF_STORAGE_KEY,
        JSON.stringify({
          values,
          selectedDate: selectedDate?.isValid()
            ? selectedDate.format('YYYY-MM-DD')
            : null,
          housingLumpSumDate: housingLumpSumDate.isValid()
            ? housingLumpSumDate.format('YYYY-MM-DD')
            : null,
          housingLoanDate: housingLoanDate.isValid()
            ? housingLoanDate.format('YYYY-MM-DD')
            : null,
          specialAccountOnly,
        })
      )
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, [
    values,
    selectedDate,
    housingLumpSumDate,
    housingLoanDate,
    specialAccountOnly,
  ])

  const dateError = (date: Dayjs) => {
    if (!date.isValid()) return t('errors.dateRequired')
    if (date.isBefore(dayjs().startOf('month'), 'month')) {
      return t('errors.dateInPast')
    }
    return undefined
  }

  const validateValues = () => {
    const nextErrors = {} as ErrorValues
    Object.keys(values).map((field: string) => {
      if (parseFloat(values[field]) < 0) {
        nextErrors[field] = t('errors.negativeValue')
      } else {
        nextErrors[field] = undefined
      }
    })

    if (specialAccountOnly === true && parseFloat(values.housingLumpSum) > 0) {
      nextErrors.specialAccountOnly = t('errors.specialAccountOnly')
    }

    const lumpSum = parseFloat(values.housingLumpSum)
    if (lumpSum > 0) {
      nextErrors.housingLumpSumDate = dateError(housingLumpSumDate)
    }

    const monthlyPayment = parseFloat(values.housingMonthlyPayment)
    if (monthlyPayment > 0) {
      if (!(parseFloat(values.housingLoanTenure) > 0)) {
        nextErrors.housingLoanTenure = t('errors.tenureRequired')
      }
      nextErrors.housingLoanDate = dateError(housingLoanDate)
    }

    setErrors({ ...nextErrors })

    return nextErrors
  }

  const handleChange =
    (field: string) => (event: React.ChangeEvent<HTMLInputElement>) => {
      const nextValue = roundTo2Dec(event.target.value)
      setValues({ ...values, [field]: nextValue })
      const nextErrors = { ...errors }
      nextErrors[field] = undefined
      setErrors({ ...nextErrors })
    }

  const handleSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSpecialAccountOnly(event.target.checked)
  }

  const handleDropdownChange = (
    event: React.ChangeEvent<HTMLSelectElement>
  ) => {
    const nextValues = { ...values }
    nextValues.bonusMonth = event.target.value
    setValues(nextValues)
  }

  const handleSubmit = () => {
    const nextErrors = validateValues()

    gtag.event({
      action: 'submit_form',
      category: 'CPF-Forecast',
      label: 'submission',
    })

    const isCorrectInput = Object.values(nextErrors).every(
      (el) => el === undefined
    )

    // Replace empty strings with 0
    const nextValues = {} as Values
    Object.keys(values).map((key) => {
      return (nextValues[key] = values[key] === '' ? '0' : values[key])
    })

    const accountValues = {
      ...nextValues,
      selectedDate,
      housingLumpSumDate,
      housingLoanDate,
      specialAccountOnly,
    } as AccountValues

    if (isCorrectInput) {
      setCalculating(false)
      const nextFutureValues = calculateFutureValues(accountValues)
      setFutureValues(nextFutureValues)

      if (Object.values(nextFutureValues.errors).length > 0) {
        setErrors({ ...nextFutureValues.errors })
      } else {
        setFutureValues(nextFutureValues)
        setCalculating(true)
        setSnackbarOpen(true)
      }
    }
  }

  const handleSnackbarClose = () => {
    setSnackbarOpen(false)
  }

  return (
    <>
      <Section>
        <p className={instructionClass}>
          {t('accountBalances.instruction')}{' '}
          <span className="inline-flex items-center">
            <InfoPopup title={t('accountBalances.infoPopup.title')}>
              <p className="text-gray-300">
                {t('accountBalances.infoPopup.text')}{' '}
                <ExternalLink
                  url="https://www.cpf.gov.sg/member/cpf-overview"
                  label="CPF"
                />
                .
              </p>
            </InfoPopup>
          </span>
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          {cpfAccounts.map((account) => (
            <div key={account.field}>
              <CurrencyInput
                value={values[account.field]}
                label={t(`accountBalances.${account.field}`)}
                field={account.field}
                error={Boolean(errors[account.field])}
                helperText={errors[account.field]}
                handleChange={handleChange}
              />
            </div>
          ))}
        </div>
      </Section>
      <Section>
        <p className={instructionClass}>
          {t('dateOfBirth.instruction')}{' '}
          <span className="inline-flex items-center">
            <InfoPopup title={t('dateOfBirth.withdrawalInfo.title')}>
              <p className="text-gray-300">
                {t('dateOfBirth.withdrawalInfo.text', { age: withdrawalAge })}{' '}
                <ExternalLink
                  url="https://www.cpf.gov.sg/member/infohub/educational-resources/heres-what-cpf-members-are-doing-with-their-cash-withdrawals-after-age-55"
                  label={t('dateOfBirth.withdrawalInfo.here')}
                />
                .
              </p>
            </InfoPopup>
          </span>
        </p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="w-full min-w-0">
            <label htmlFor="cpf-date-of-birth" className={fieldLabel}>
              {t('dateOfBirth.label')}
            </label>
            <input
              id="cpf-date-of-birth"
              type="date"
              value={selectedDate?.format('YYYY-MM-DD')}
              onChange={(e) => handleDateChange(dayjs(e.target.value))}
              className={`cpf-date box-border min-w-0 max-w-full appearance-none ${inputClass}`}
            />
          </div>
        </div>
      </Section>
      <Section>
        <p className={instructionClass}>
          {t('salary.instruction')}{' '}
          <span className="inline-flex items-center">
            <InfoPopup title={t('salary.contributionInfo.title')}>
              <p className="text-gray-300">
                <ExternalLink
                  url="https://www.cpf.gov.sg/employer/employer-obligations/how-much-cpf-contributions-to-pay"
                  label={t('salary.contributionInfo.when55')}
                />
                {t('salary.contributionInfo.employerContribution')}
              </p>
              <p className="text-gray-300 mt-3">
                {t('salary.contributionInfo.owCeilingText')}{' '}
                <ExternalLink
                  url="https://www.cpf.gov.sg/member/infohub/news/cpf-related-announcements/budget-highlights-2023"
                  label={t('salary.contributionInfo.owCeiling')}
                />
                .
              </p>
            </InfoPopup>
          </span>
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <CurrencyInput
              value={values.monthlySalary}
              label={t('salary.monthlySalary')}
              field="monthlySalary"
              error={Boolean(errors.monthlySalary)}
              helperText={errors.monthlySalary}
              handleChange={handleChange}
            />
          </div>
          <div>
            <label htmlFor="cpf-salary-increase" className={fieldLabel}>
              {t('salary.salaryIncrease')}
            </label>
            <input
              id="cpf-salary-increase"
              type="number"
              value={values.salaryIncreaseRate}
              onChange={handleChange('salaryIncreaseRate')}
              className={`${fieldClass} placeholder-gray-500 sm:text-sm`}
              placeholder={t('salary.salaryIncreasePlaceholder')}
            />
          </div>
        </div>
      </Section>

      <details className={`group mb-6 text-gray-300 ${surfaceCard}`}>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-4 text-sm font-medium text-ink sm:px-6 [&::-webkit-details-marker]:hidden">
          <span>{t('optional.summary')}</span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
            className="h-5 w-5 shrink-0 text-accent transition-transform group-open:rotate-180"
          >
            <path
              fillRule="evenodd"
              d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z"
              clipRule="evenodd"
            />
          </svg>
        </summary>
        <div className="space-y-8 border-t border-raised px-4 py-5 sm:px-6">
          <div>
            <p className="mb-3 text-sm leading-relaxed">
              {t('optional.bonusTitle')}{' '}
              <InfoPopup title={t('optional.bonusInfoTitle')}>
                <p className="text-sm text-gray-300">
                  {t('optional.bonusInfoBefore')}{' '}
                  <ExternalLink
                    url="https://www.cpf.gov.sg/employer/faq/employer-obligations/what-payments-attract-cpf-contributions/how-do-i-calculate-the-additional-wage--aw--ceiling-and-the-amou"
                    label={t('optional.bonusInfoLink')}
                  />{' '}
                  {t('optional.bonusInfoAfter')}
                </p>
              </InfoPopup>
            </p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="months-of-bonus" className={fieldLabel}>
                  {t('optional.monthsOfBonus')}
                </label>
                <div className="relative">
                  <input
                    id="months-of-bonus"
                    type="number"
                    min="0"
                    value={values.monthsOfBonus}
                    onChange={handleChange('monthsOfBonus')}
                    className={`${inputClass} pr-16`}
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-gray-400">
                    {t('optional.monthsSuffix')}
                  </span>
                </div>
                {errors.monthsOfBonus && (
                  <p className="mt-2 text-sm text-red-400">
                    {errors.monthsOfBonus}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="bonus-month" className={fieldLabel}>
                  {t('optional.bonusMonth')}
                </label>
                <div className="relative">
                  <select
                    id="bonus-month"
                    value={values.bonusMonth}
                    onChange={handleDropdownChange}
                    className={`${inputClass} appearance-none pr-9`}
                  >
                    {monthNames.map((name, index) => (
                      <option key={name} value={String(index)}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-gray-400"
                  >
                    <path
                      fillRule="evenodd"
                      d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          <div>
            <p className="mb-3 text-sm leading-relaxed">
              {t('optional.lumpSumTitle')}{' '}
              <InfoPopup title={t('optional.housingInfoTitle')}>
                <p className="text-sm text-gray-300">
                  {t('optional.housingLumpInfo')}{' '}
                  <ExternalLink
                    url="https://www.cpf.gov.sg/member/home-ownership/using-your-cpf-to-buy-a-home"
                    label={t('optional.housingScheme')}
                  />
                  .
                </p>
              </InfoPopup>
            </p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <CurrencyInput
                value={values.housingLumpSum}
                label={t('optional.lumpSum')}
                field="housingLumpSum"
                error={Boolean(errors.housingLumpSum)}
                helperText={errors.housingLumpSum}
                handleChange={handleChange}
              />
              <div>
                <label htmlFor="lump-sum-date" className={fieldLabel}>
                  {t('optional.lumpSumDate')}
                </label>
                <input
                  id="lump-sum-date"
                  type="date"
                  min={dayjs().format('YYYY-MM-DD')}
                  value={
                    housingLumpSumDate.isValid()
                      ? housingLumpSumDate.format('YYYY-MM-DD')
                      : ''
                  }
                  onChange={(event) =>
                    handleHousingLumpSumDateChange(
                      event.target.value ? dayjs(event.target.value) : dayjs('')
                    )
                  }
                  className={`cpf-date ${inputClass}`}
                />
                {errors.housingLumpSumDate && (
                  <p className="mt-2 text-sm text-red-400">
                    {errors.housingLumpSumDate}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div>
            <p className="mb-3 text-sm leading-relaxed">
              {t('optional.loanTitle')}{' '}
              <InfoPopup title={t('optional.housingInfoTitle')}>
                <p className="text-sm text-gray-300">
                  {t('optional.housingLoanInfo')}{' '}
                  <ExternalLink
                    url="https://www.cpf.gov.sg/member/home-ownership/using-your-cpf-to-buy-a-home"
                    label={t('optional.housingScheme')}
                  />
                  .
                </p>
              </InfoPopup>
            </p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <CurrencyInput
                value={values.housingMonthlyPayment}
                label={t('optional.monthlyPayment')}
                field="housingMonthlyPayment"
                error={Boolean(errors.housingMonthlyPayment)}
                helperText={errors.housingMonthlyPayment}
                handleChange={handleChange}
              />
              <div>
                <label htmlFor="loan-tenure" className={fieldLabel}>
                  {t('optional.tenure')}
                </label>
                <div className="relative">
                  <input
                    id="loan-tenure"
                    type="number"
                    min="0"
                    value={values.housingLoanTenure}
                    onChange={handleChange('housingLoanTenure')}
                    className={`${inputClass} pr-16`}
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-gray-400">
                    {t('optional.yearsSuffix')}
                  </span>
                </div>
                {errors.housingLoanTenure && (
                  <p className="mt-2 text-sm text-red-400">
                    {errors.housingLoanTenure}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="loan-date" className={fieldLabel}>
                  {t('optional.loanDate')}
                </label>
                <input
                  id="loan-date"
                  type="date"
                  min={dayjs().format('YYYY-MM-DD')}
                  value={
                    housingLoanDate.isValid()
                      ? housingLoanDate.format('YYYY-MM-DD')
                      : ''
                  }
                  onChange={(event) =>
                    handleHousingLoanDateChange(
                      event.target.value ? dayjs(event.target.value) : dayjs('')
                    )
                  }
                  className={`cpf-date ${inputClass}`}
                />
                {errors.housingLoanDate && (
                  <p className="mt-2 text-sm text-red-400">
                    {errors.housingLoanDate}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div>
            <p className="mb-3 text-sm leading-relaxed">
              {t('optional.saTitle')}{' '}
              <InfoPopup title={t('optional.saInfoTitle')}>
                <p className="text-sm text-gray-300">
                  {t('optional.saInfoBefore')}{' '}
                  <ExternalLink
                    url="https://www.cpf.gov.sg/eSvc/Web/Schemes/OAToSATransfer/FundTransferRequest"
                    label={t('optional.saInfoLink')}
                  />{' '}
                  {t('optional.saInfoAfter')}
                </p>
              </InfoPopup>
            </p>
            <label className="flex items-start gap-3 text-sm leading-relaxed">
              <input
                type="checkbox"
                checked={specialAccountOnly}
                onChange={handleSelect}
                name="specialAccountOnly"
                className="mt-1 h-4 w-4 accent-[#1761ff]"
              />
              <span>{t('optional.saLabel')}</span>
            </label>
            {errors.specialAccountOnly && (
              <p className="mt-2 text-sm text-red-400">
                {errors.specialAccountOnly}
              </p>
            )}
          </div>
        </div>
      </details>

      <div className="mt-4 mb-6">
        <button
          className={`${blueButton} transform rounded-full px-8 py-3 font-medium shadow-lg transition-all hover:scale-105 hover:shadow-xl`}
          onClick={handleSubmit}
        >
          {t('submit')}
        </button>
      </div>

      {snackbarOpen && (
        <div className="fixed bottom-4 right-4 bg-green-600 text-white p-3 rounded shadow-lg z-50">
          <span>{t('success')}</span>
          <button
            className="ml-2 text-white hover:text-gray-200"
            onClick={handleSnackbarClose}
          >
            &times;
          </button>
        </div>
      )}
    </>
  )
}

export default UserInput

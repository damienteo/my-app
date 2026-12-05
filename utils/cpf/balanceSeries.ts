import type { Entry } from './types'

export interface YearlyBalancePoint {
  year: string
  ordinaryAccount: number
  specialAccount: number
  mediSaveAccount: number
  retirementAccount: number
  total: number
}

/**
 * Collapses monthly CPF transaction entries into one year-end snapshot per
 * calendar year across the pre-55 and 55-to-65 forecast horizons.
 */
export function buildYearlyBalanceSeries(
  history: Entry[],
  historyAfterWithdrawalAge: Entry[]
): YearlyBalancePoint[] {
  const byYear = new Map<string, Entry>()

  for (const entry of [...history, ...historyAfterWithdrawalAge]) {
    const parts = entry.date.trim().split(/\s+/)
    const year = parts[1] ?? parts[0]
    if (!year) continue
    byYear.set(year, entry)
  }

  return Array.from(byYear.entries()).map(([year, entry]) => {
    const ordinaryAccount = Math.max(0, Math.round(entry.ordinaryAccount))
    const specialAccount = Math.max(0, Math.round(entry.specialAccount))
    const mediSaveAccount = Math.max(0, Math.round(entry.mediSaveAccount ?? 0))
    const retirementAccount = Math.max(
      0,
      Math.round(entry.retirementAccount ?? 0)
    )
    return {
      year,
      ordinaryAccount,
      specialAccount,
      mediSaveAccount,
      retirementAccount,
      total:
        ordinaryAccount + specialAccount + mediSaveAccount + retirementAccount,
    }
  })
}

export function formatCompactSgd(value: number): string {
  if (value >= 1_000_000) {
    const m = value / 1_000_000
    return `$${Number.isInteger(m) ? m : m.toFixed(1)}M`
  }
  if (value >= 1_000) {
    return `$${Math.round(value / 1_000)}k`
  }
  return `$${Math.round(value)}`
}

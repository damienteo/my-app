import dayjs from 'dayjs'
import { Person } from '../../../utils/cpf/classes/person'
import { getAge } from '../../../utils/cpf/cpfForecast'
import { withdrawalAge } from '../../../constants'

const sixteenYearsAgo = dayjs().subtract(16, 'year')
const withdrawalAgeBirthDate = dayjs().subtract(withdrawalAge, 'year')

const values = {
  selectedDate: sixteenYearsAgo,
  housingLumpSum: '3000',
  housingLumpSumDate: dayjs(),
  housingMonthlyPayment: '0',
  housingLoanTenure: '0',
  housingLoanDate: dayjs(),
}

const withdrawalValues = {
  ...values,
  selectedDate: withdrawalAgeBirthDate,
}

const housingLoanValues = {
  ...values,
  housingMonthlyPayment: '200',
  housingLoanTenure: '10.1',
  housingLoanDate: dayjs().add(1, 'year'),
}

describe('Person', () => {
  test('Initializes with Birthdate', () => {
    const newAccount = new Person(values)

    expect(newAccount.birthDate.format('DD/MM/YYYY')).toBe(
      sixteenYearsAgo.format('DD/MM/YYYY')
    )
  })

  describe('#age', () => {
    test('Returns the age as sixteen years old', () => {
      const newAccount = new Person(values)

      expect(newAccount.age).toBe(16)
    })

    test('Returns the age as withdrawal age', () => {
      const newAccount = new Person(withdrawalValues)

      expect(newAccount.age).toBe(withdrawalAge)
    })
  })

  describe('#updateTimePeriod', () => {
    let newAccount: Person

    beforeAll(() => {
      jest.useFakeTimers()
      jest.setSystemTime(new Date('2026-01-15T00:00:00.000Z'))

      newAccount = new Person({
        ...values,
        selectedDate: dayjs().subtract(16, 'year'),
      })

      for (let i = 0; i < 120; i++) {
        newAccount.updateTimePeriod()
      }
    })

    afterAll(() => {
      jest.useRealTimers()
    })

    test('Returns the age as twenty six years old after 120 months (10 years)', () => {
      expect(newAccount.age).toBe(26)
    })

    test('Returns the current date as ten years in the future after 120 months (10 years)', () => {
      const nextDate = dayjs().add(10, 'year').format('DD/MM/YYYY')
      expect(newAccount.date.format('DD/MM/YYYY')).toBe(nextDate)
    })
  })

  describe('#monthsTillWithdrawal', () => {
    test('Returns the age as sixteen years old', () => {
      const newAccount = new Person(values)

      const currentAgeInMonths = getAge(sixteenYearsAgo, 'months')
      const monthsTillWithdrawal = withdrawalAge * 12 - currentAgeInMonths

      expect(newAccount.monthsTillWithdrawal).toBe(monthsTillWithdrawal)
    })
  })

  describe('#reachedWithdrawalAge', () => {
    test('Elderly person', () => {
      const newAccount = new Person(withdrawalValues)

      // Requires setting of boolean, so that updateAccountsAtWithdrawalAge method can provide a distinct boundary between the time periods before and after withdrawal age
      newAccount.setReachedWithdrawalAge()
      expect(newAccount.reachedWithdrawalAge).toBe(true)
    })

    test('Young person', () => {
      const newAccount = new Person(values)

      expect(newAccount.reachedWithdrawalAge).toBe(false)
    })
  })

  describe('#housingLoan', () => {
    const newAccount = new Person(housingLoanValues)

    test('Should give correct tenure in months', () => {
      expect(newAccount.housingLoanTenureInMonths).toBe(
        parseInt(housingLoanValues.housingLoanTenure) * 12
      )
    })

    test('Should decrement tenure when method is called', () => {
      const months = 10

      for (let i = 0; i < months; i++) {
        newAccount.decrementLoanTenure()
      }
      expect(newAccount.housingLoanTenureInMonths).toBe(
        parseInt(housingLoanValues.housingLoanTenure) * 12 - months
      )
    })

    test('Should return loan amount', () => {
      expect(newAccount.housingMonthlyPayment).toBe(
        parseInt(housingLoanValues.housingMonthlyPayment)
      )
    })

    test('Should return lump sum amount', () => {
      expect(newAccount.housingLumpSum).toBe(
        parseInt(housingLoanValues.housingLumpSum)
      )
    })

    test('Should set housing loan tenure', () => {
      newAccount.housingLoanTenureInMonths = 5
      expect(newAccount.housingLoanTenureInMonths).toBe(5)
    })

    test('Should clear lump sum amount', () => {
      newAccount.clearHousingLumpSum()
      expect(newAccount.housingLumpSum).toBe(0)
    })
  })
})

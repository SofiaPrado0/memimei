import { total } from './ledger'
import type { Card, RecurringIncome, Transaction } from './models'
import { maxAmountCents } from './money'
import { validatePeriod, validateSeries } from './series'

export function validateRecurringIncome(income: RecurringIncome, cards: Card[]) {
  const error = validateSeries(income, cards, 'income') || validatePeriod(income)
  if (error) return error
  const { amountCents, method } = income
  if (!Number.isInteger(amountCents) || amountCents < 1 || amountCents > maxAmountCents)
    return 'Digite um valor mensal entre R$ 0,01 e R$ 9.999.999,99.'
  if (method !== undefined && method !== 'cash' && method !== 'pix')
    return 'Confira a forma de recebimento.'
  return ''
}

export function receiptSummary(entries: Transaction[], today: string) {
  const automatic = entries
    .filter((t) => t.recurringIncomeId)
    .sort((a, b) => a.date.localeCompare(b.date))
  const scheduled = total(automatic)
  const posted = total(automatic.filter((t) => t.date <= today))
  return { automatic, scheduled, posted, pending: scheduled - posted }
}

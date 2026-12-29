import { isExpense, monthlyEntries, total } from './ledger'
import type { Card, Debit, Ledger } from './models'
import { maxAmountCents } from './money'
import { seriesEntries, validatePeriod, validateSeries } from './series'

export function validateSchedule(debit: Debit) {
  const periodError = validatePeriod(debit)
  if (periodError) return periodError
  const { totalCents, count } = debit
  if (!Number.isSafeInteger(totalCents) || totalCents < count || totalCents > maxAmountCents)
    return 'O total deve cobrir ao menos R$ 0,01 por parcela e ser de até R$ 9.999.999,99.'
  return ''
}

export function validateDebit(debit: Debit, cards: Card[]) {
  return validateSeries(debit, cards, 'expense') || validateSchedule(debit)
}

export function installments(debit: Debit) {
  return seriesEntries(debit)
}

export function incomeForMonth(incomes: Record<string, number>, month: string) {
  const since = Object.keys(incomes)
    .filter((start) => start <= month)
    .sort()
    .pop()
  return since ? incomes[since] : undefined
}

export function debitSummary(ledger: Ledger, month: string, draft?: Debit) {
  const monthEntries = monthlyEntries(ledger.transactions, month)
  const entries = monthEntries.filter(isExpense)
  const otherExpenses = total(entries.filter((t) => !t.debitId))
  const automatic = entries.filter((t) => t.debitId && t.debitId !== draft?.id)
  if (draft) automatic.push(...monthlyEntries(installments(draft), month))
  const committed = total(automatic)
  const planned = incomeForMonth(ledger.monthlyIncomes, month)
  const receipts = monthEntries.filter((t) => t.recurringIncomeId)
  const scheduledIncome = total(receipts)
  const income = planned ?? (receipts.length ? scheduledIncome : undefined)
  const afterDebits = income === undefined ? undefined : income - committed
  return {
    income,
    scheduledIncome,
    fromReceipts: planned === undefined && receipts.length > 0,
    committed,
    otherExpenses,
    afterDebits,
    remaining: afterDebits === undefined ? undefined : afterDebits - otherExpenses,
    share: income ? committed / income : undefined,
    automatic: automatic.sort((a, b) => a.date.localeCompare(b.date)),
  }
}

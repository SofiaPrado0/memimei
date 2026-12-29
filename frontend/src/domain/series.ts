import { categories, type EntryType } from './categories'
import { daysInMonth, monthOf, pad, shiftMonth } from './dates'
import { walletId, type Card, type MonthlySeries, type Series, type Transaction } from './models'

export const maxMonths = 120

export function dueDate(firstDue: string, position: number) {
  const month = shiftMonth(monthOf(firstDue), position - 1)
  const day = Math.min(Number(firstDue.slice(-2)), daysInMonth(month))
  return month + '-' + pad(day)
}

export function validMonth(month: string) {
  return /^(19\d{2}|20\d{2}|21\d{2})-(0[1-9]|1[0-2])$/.test(month)
}

export function validatePeriod({ count, activeCount, firstDue }: MonthlySeries) {
  if (!Number.isInteger(count) || count < 1 || count > maxMonths) return 'Escolha de 1 a 120 meses.'
  if (!Number.isInteger(activeCount) || activeCount < 1 || activeCount > count)
    return 'Confira a quantidade de meses ativos.'
  if (
    !validMonth(monthOf(firstDue)) ||
    !/-(0[1-9]|[12]\d|3[01])$/.test(firstDue) ||
    dueDate(firstDue, 1) !== firstDue ||
    dueDate(firstDue, count) > '2199-12-31'
  )
    return 'Confira a primeira data. O último lançamento deve ocorrer até 2199.'
  return ''
}

export function validateSeries(series: MonthlySeries, cards: Card[], type: EntryType) {
  if (!series.description.trim() || series.description.trim().length > 60)
    return 'Informe uma descrição de até 60 caracteres.'
  if (categories[series.categoryId]?.type !== type)
    return type === 'income'
      ? 'Escolha uma categoria de entrada.'
      : 'Escolha uma categoria de saída.'
  if (series.accountId !== walletId && !cards.some((c) => c.id === series.accountId))
    return 'Selecione uma conta do seu perfil.'
  return ''
}

export function isAutomatic(entry: Transaction) {
  return Boolean(entry.recurringIncomeId || entry.debitId)
}

export function seriesEntries(series: Series): Transaction[] {
  const { id, description, accountId, categoryId, firstDue, count, activeCount } = series
  return Array.from({ length: activeCount }, (_, index) => {
    const installment = index + 1
    const base = {
      description,
      accountId,
      categoryId,
      date: dueDate(firstDue, installment),
      installment,
    }
    if ('amountCents' in series) {
      return {
        ...base,
        id: 'in:' + id + ':' + installment,
        recurringIncomeId: id,
        amountCents: series.amountCents,
        method: series.method,
      }
    }
    const extra = index < series.totalCents % count ? 1 : 0
    return {
      ...base,
      id: id + ':' + installment,
      debitId: id,
      amountCents: Math.floor(series.totalCents / count) + extra,
    }
  })
}

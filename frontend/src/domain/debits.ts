import { categories } from './categories'
import { daysInMonth, monthOf, pad, shiftMonth } from './dates'
import { isExpense, monthlyEntries, total } from './ledger'
import { walletId, type Card, type Debit, type Ledger, type Transaction } from './models'
import { maxAmountCents } from './money'

export const maxInstallments = 120

export function dueDate(firstDue: string, position: number) {
  const month = shiftMonth(monthOf(firstDue), position - 1)
  const day = Math.min(Number(firstDue.slice(-2)), daysInMonth(month))
  return month + '-' + pad(day)
}

export function validMonth(month: string) {
  return /^(19\d{2}|20\d{2}|21\d{2})-(0[1-9]|1[0-2])$/.test(month)
}

export function validateSchedule(debit: Debit) {
  const { count, totalCents, firstDue, activeCount } = debit
  if (!Number.isInteger(count) || count < 1 || count > maxInstallments)
    return 'Escolha de 1 a 120 parcelas.'
  if (!Number.isInteger(activeCount) || activeCount < 1 || activeCount > count)
    return 'Confira a quantidade de parcelas ativas.'
  if (!Number.isSafeInteger(totalCents) || totalCents < count || totalCents > maxAmountCents)
    return 'O total deve cobrir ao menos R$ 0,01 por parcela e ser de até R$ 9.999.999,99.'
  if (
    !validMonth(monthOf(firstDue)) ||
    !/-(0[1-9]|[12]\d|3[01])$/.test(firstDue) ||
    dueDate(firstDue, 1) !== firstDue ||
    dueDate(firstDue, count) > '2199-12-31'
  )
    return 'Confira o primeiro vencimento. A última parcela deve vencer até 2199.'
  return ''
}

export function validateDebit(debit: Debit, cards: Card[]) {
  if (!debit.description.trim() || debit.description.trim().length > 60)
    return 'Informe uma descrição de até 60 caracteres.'
  if (categories[debit.categoryId]?.type !== 'expense') return 'Escolha uma categoria de saída.'
  if (debit.accountId !== walletId && !cards.some((c) => c.id === debit.accountId))
    return 'Selecione uma conta do seu perfil.'
  return validateSchedule(debit)
}

export function installments(debit: Debit): Transaction[] {
  const { id, description, accountId, categoryId, firstDue, totalCents, count } = debit
  const base = Math.floor(totalCents / count)
  const remainder = totalCents % count
  return Array.from({ length: debit.activeCount }, (_, i) => ({
    id: id + ':' + (i + 1),
    debitId: id,
    installment: i + 1,
    date: dueDate(firstDue, i + 1),
    amountCents: base + Number(i < remainder),
    description,
    accountId,
    categoryId,
  }))
}

export function incomeForMonth(incomes: Record<string, number>, month: string) {
  const since = Object.keys(incomes)
    .filter((start) => start <= month)
    .sort()
    .pop()
  return since ? incomes[since] : undefined
}

export function debitSummary(ledger: Ledger, month: string, draft?: Debit) {
  const entries = monthlyEntries(ledger.transactions, month).filter(isExpense)
  const otherExpenses = total(entries.filter((t) => !t.debitId))
  const automatic = entries.filter((t) => t.debitId && t.debitId !== draft?.id)
  if (draft) automatic.push(...monthlyEntries(installments(draft), month))
  const committed = total(automatic)
  const income = incomeForMonth(ledger.monthlyIncomes, month)
  const afterDebits = income === undefined ? undefined : income - committed
  return {
    income,
    committed,
    otherExpenses,
    afterDebits,
    remaining: afterDebits === undefined ? undefined : afterDebits - otherExpenses,
    share: income ? committed / income : undefined,
    automatic: automatic.sort((a, b) => a.date.localeCompare(b.date)),
  }
}

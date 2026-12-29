import { monthOf } from '@/domain/dates'
import { validateDebit } from '@/domain/debits'
import { isExpense } from '@/domain/ledger'
import { walletId, type Profile, type Transaction } from '@/domain/models'
import { validateRecurringIncome } from '@/domain/recurringIncome'
import { isAutomatic, seriesEntries } from '@/domain/series'
import { normalize } from '@/domain/text'
import { backupSchema } from './backupSchema'

export class BackupError extends Error {}

export function checkSize(bytes: number) {
  if (bytes > 8 * 1024 * 1024) throw new BackupError('O limite para um backup é 8 MB.')
}

function unique(items: { id: string }[]) {
  if (new Set(items.map((item) => item.id)).size !== items.length)
    throw new BackupError('O arquivo contém registros repetidos.')
}

function occurrence(t: Transaction) {
  return t.recurringIncomeId
    ? 'in:' + t.recurringIncomeId + ':' + t.installment
    : t.debitId + ':' + t.installment
}

function checkSchedule(profile: Profile) {
  const expected = new Map<string, Transaction>()
  const invalid = new BackupError(
    'As parcelas ou os recebimentos do backup estão incompletos ou inconsistentes.',
  )
  for (const series of [...profile.debits, ...profile.recurringIncomes]) {
    const error =
      'totalCents' in series
        ? validateDebit(series, profile.cards)
        : validateRecurringIncome(series, profile.cards)
    if (error || expected.size + series.activeCount > profile.transactions.length) throw invalid
    for (const item of seriesEntries(series)) expected.set(occurrence(item), item)
  }
  for (const item of profile.transactions) {
    if (!isAutomatic(item)) continue
    const key = occurrence(item)
    const entry = expected.get(key)
    if (
      !entry ||
      entry.date !== item.date ||
      entry.amountCents !== item.amountCents ||
      entry.accountId !== item.accountId ||
      entry.categoryId !== item.categoryId ||
      entry.description !== item.description ||
      entry.method !== item.method
    )
      throw invalid
    expected.delete(key)
  }
  if (expected.size) throw invalid
}

function checkProfile(profile: Profile) {
  unique(profile.cards)
  unique(profile.transactions)
  unique(profile.debits)
  unique(profile.recurringIncomes)
  unique(Object.values(profile.plans).filter((plan) => plan !== undefined))
  const accounts = new Set([walletId, ...profile.cards.map((c) => c.id)])
  const names = new Set(profile.cards.map((c) => normalize(c.name)))
  if (names.size !== profile.cards.length) throw new BackupError('Há cartões com o mesmo nome.')
  for (const item of profile.transactions) {
    if (
      !accounts.has(item.accountId) ||
      (item.destinationId &&
        (!accounts.has(item.destinationId) || item.accountId === item.destinationId))
    )
      throw new BackupError('Confira as contas e transferências deste backup.')
    if (
      item.billPlanId &&
      (!isExpense(item) || profile.plans[monthOf(item.date)]?.id !== item.billPlanId)
    )
      throw new BackupError('Um lançamento está vinculado a uma meta inválida.')
  }
  checkSchedule(profile)
}

export function readBackup(text: string) {
  checkSize(new TextEncoder().encode(text).length)
  let data: unknown
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    throw new BackupError('Não consegui ler o JSON. Escolha um backup completo do memimei.')
  }
  if (
    data &&
    typeof data === 'object' &&
    'app' in data &&
    data.app === 'memimei' &&
    'version' in data &&
    data.version !== 1
  )
    throw new BackupError('Esta versão do backup não é compatível com o app.')
  const parsed = backupSchema.safeParse(data)
  if (!parsed.success)
    throw new BackupError('Backup inválido. Escolha um JSON exportado pelo memimei.')
  checkProfile(parsed.data.profile)
  return parsed.data
}

export function createBackup(user: Profile, now = new Date()) {
  const exportedAt = now.toISOString()
  const profile = { ...user }
  delete profile.version
  const content = JSON.stringify({ app: 'memimei', version: 1, exportedAt, profile })
  readBackup(content)
  const name =
    normalize(user.name)
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'perfil'
  const timestamp = exportedAt.replace(/[:.]/g, '-')
  return { filename: `memimei-${name}-${timestamp}.json`, content }
}

export type ProfileBackup = ReturnType<typeof readBackup>

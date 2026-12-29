import test from 'node:test'
import assert from 'node:assert/strict'
import { mockLedger } from '@/data/mockLedger'
import { BackupError, checkSize, createBackup, readBackup } from '@/data/profileBackup'
import { accountBalances } from '@/domain/ledger'
import { walletId, type Profile, type Debit, type RecurringIncome } from '@/domain/models'
import { seriesEntries } from '@/domain/series'
import { initialUsers, usersReducer } from '@/domain/users'

const income: RecurringIncome = {
  id: 'serie',
  description: 'Salário',
  categoryId: 'salary',
  method: 'pix',
  accountId: walletId,
  firstDue: '2028-01-31',
  amountCents: 120033,
  count: 12,
  activeCount: 4,
}
const debit: Debit = {
  id: 'serie',
  description: 'Notebook',
  categoryId: 'shopping',
  accountId: 'purple',
  firstDue: '2028-01-31',
  totalCents: 215000,
  count: 9,
  activeCount: 9,
}
const ledger = mockLedger('2028-01-26')
const user: Profile = {
  ...ledger,
  id: 'ana',
  name: 'Ana Cláudia',
  themeId: 'talitah',
  openingCents: 5500,
  monthlyIncomes: { '2027-11': 450000, '2028-02': 0 },
  plans: { '2028-01': { id: 'meta', name: 'Viagem', targetCents: 25800, billsCents: 55000 } },
  recurringIncomes: [income],
  debits: [debit],
  transactions: [
    ...ledger.transactions,
    ...seriesEntries(income),
    ...seriesEntries(debit),
    {
      id: 'transf',
      date: '2028-02-01',
      accountId: 'purple',
      destinationId: 'black',
      amountCents: 4500,
      description: 'Reserva',
    },
    {
      id: 'bill',
      date: '2028-01-31',
      categoryId: 'home',
      accountId: 'black',
      billPlanId: 'meta',
      amountCents: 5000,
      description: 'Água',
    },
  ],
}
const backup = createBackup({ ...user, version: 4 }, new Date('2028-02-29T12:34:56Z'))
const restore = (profile: Profile, replace = false) => ({
  type: 'restoreProfile' as const,
  profile,
  replace,
})
const other: Profile = { ...user, id: 'outro', name: 'Sofia', themeId: 'happy', openingCents: 1100 }
const before = { activeId: other.id, profiles: [other] }

test('o JSON recupera apenas o perfil exportado, sem a versão interna da API', () => {
  const loaded = readBackup('\uFEFF' + backup.content)
  assert.equal(loaded.exportedAt, '2028-02-29T12:34:56.000Z')
  assert.match(backup.filename, /^memimei-ana-claudia-.*\.json$/)
  assert.equal('version' in loaded.profile, false)
  const after = usersReducer(initialUsers, restore(loaded.profile))
  assert.deepEqual(after, JSON.parse(JSON.stringify({ activeId: user.id, profiles: [user] })))
  for (const date of ['2028-01-31', '2028-02-29', '2029-04-30']) {
    assert.deepEqual(accountBalances(after.profiles[0], date), accountBalances(user, date))
  }
})

test('importar exige confirmação para substituir e preserva os demais usuários', () => {
  const first = usersReducer(before, restore(user))
  assert.equal(first.activeId, user.id)
  assert.throws(() => usersReducer(first, restore(user)))
  assert.throws(() => usersReducer(before, restore(user, true)))
  assert.throws(() => usersReducer(before, restore({ ...user, name: ' SOFÍA ' })))
  const next = usersReducer(first, restore({ ...user, name: 'Ana' }, true))
  assert.deepEqual(
    next.profiles.map((p) => p.name),
    ['Ana', 'Sofia'],
  )
  assert.equal(next.profiles[1], other)
  assert.deepEqual(next.profiles[0].transactions, user.transactions)
})

test('rejeita documento truncado, formato alheio, versão desconhecida e tamanho excessivo', () => {
  for (const text of ['{', 'null', '{"app":"memimei","version":2}', JSON.stringify(before)])
    assert.throws(() => readBackup(text), BackupError)
  assert.throws(() => checkSize(8 * 1024 * 1024 + 1), BackupError)
})

test('rejeita valores, referências, temas, datas e IDs inválidos antes de restaurar', () => {
  const item = user.transactions[0]
  const invalid = [
    { themeId: 'inexistente' },
    { name: ' ' },
    { openingCents: -1 },
    { monthlyIncomes: { '2028-13': 100 } },
    { cards: [] },
    { plans: {} },
    { transactions: [...user.transactions, item] },
    ...[
      { amountCents: 1.5 },
      { accountId: 'outro' },
      { categoryId: 'inexistente' },
      { date: '2028-02-30' },
      { destinationId: 'black' },
    ].map((change) => ({ transactions: [{ ...item, ...change }, ...user.transactions.slice(1)] })),
  ]
  for (const change of invalid) {
    const raw = { ...JSON.parse(backup.content), profile: { ...user, ...change } }
    assert.throws(() => readBackup(JSON.stringify(raw)), BackupError)
  }
})

test('exige todas as parcelas e os recebimentos ativos uma única vez', () => {
  const entries = user.transactions
  const first = entries.find((t) => t.debitId)!
  const extra = { ...first, id: 'extra' }
  for (const transactions of [
    entries.filter((t) => t !== first),
    [...entries, extra],
    entries.map((t) => (t.recurringIncomeId ? { ...t, amountCents: 11 } : t)),
  ])
    assert.throws(() => createBackup({ ...user, transactions }), BackupError)
})

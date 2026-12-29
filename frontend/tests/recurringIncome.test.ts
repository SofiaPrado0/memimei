import assert from 'node:assert/strict'
import test from 'node:test'
import { decodeProfile, encodeProfile, encodeTransaction } from '@/data/apiCodec'
import { debitSummary } from '@/domain/debits'
import { accountBalances, monthlyEntries } from '@/domain/ledger'
import {
  emptyLedger,
  walletId,
  type Profile,
  type RecurringIncome,
  type Debit,
} from '@/domain/models'
import { receiptSummary, validateRecurringIncome } from '@/domain/recurringIncome'
import { calculateBudget } from '@/domain/savings'
import { seriesEntries } from '@/domain/series'
import { usersReducer } from '@/domain/users'

const income: RecurringIncome = {
  id: 'serie',
  description: 'Estágio',
  accountId: 'card',
  categoryId: 'salary',
  amountCents: 200050,
  method: 'pix',
  firstDue: '2028-01-31',
  count: 3,
  activeCount: 3,
}

const debit: Debit = {
  id: income.id,
  description: 'Computador',
  categoryId: 'shopping',
  accountId: walletId,
  firstDue: '2028-01-15',
  count: 3,
  activeCount: 3,
  totalCents: 90000,
}

const profile: Profile = {
  ...emptyLedger(),
  id: 'ana',
  name: 'Ana',
  themeId: 'kitty',
  cards: [{ id: 'card', name: 'Dia a dia', styleId: 'blue', openingCents: 0 }],
}

const initial = {
  activeId: profile.id,
  profiles: [profile, { ...profile, id: 'bia', name: 'Bia' }],
}

test('repete o valor mensal e credita cada recebimento na conta e na data previstas', () => {
  const saved = usersReducer(initial, { type: 'saveRecurringIncome', income }).profiles[0]
  assert.deepEqual(
    saved.transactions.map((t) => t.date),
    ['2028-01-31', '2028-02-29', '2028-03-31'],
  )
  assert.equal(accountBalances(saved, '2028-01-30').balance, 0)
  assert.equal(accountBalances(saved, '2028-02-28').accounts.get('card'), 200050)
  assert.equal(accountBalances(saved, '2028-02-29').balance, 400100)
  assert.equal(accountBalances(saved, '2028-04-01').balance, 600150)
  const budget = calculateBudget('2028-01', '2028-01-30', saved.transactions)
  assert.equal(budget.income, 0)
  assert.equal(budget.waiting, 200050)
})

test('separa recebido e a receber e usa a renda definida sem somar o salário de novo', () => {
  const extra = { ...income, id: 'extra', firstDue: '2028-01-01', amountCents: 15000 }
  const ledger = {
    ...profile,
    transactions: [
      ...seriesEntries(income),
      ...seriesEntries(extra),
      ...seriesEntries(debit),
      {
        id: 'manual',
        accountId: walletId,
        description: 'Venda',
        date: '2028-01-10',
        categoryId: 'sales' as const,
        amountCents: 10000,
      },
      {
        id: 'pix',
        accountId: walletId,
        description: 'Transferência',
        date: '2028-01-10',
        destinationId: 'card',
        amountCents: 5000,
      },
    ],
  }
  const entries = monthlyEntries(ledger.transactions, '2028-01')
  const summary = receiptSummary(entries, '2028-01-01')
  assert.equal(summary.posted, 15000)
  assert.equal(summary.pending, 200050)
  assert.equal(summary.scheduled, 215050)
  assert.equal(debitSummary(ledger, '2028-01').remaining, 185050)
  assert.equal(debitSummary(ledger, '2028-04').income, undefined)
  const planned = { ...ledger, monthlyIncomes: { '2028-01': 250000, '2028-02': 0 } }
  assert.equal(debitSummary(planned, '2028-01').remaining, 220000)
  assert.equal(debitSummary(planned, '2028-02').income, 0)
  assert.equal(debitSummary(planned, '2028-02').fromReceipts, false)
})

test('rejeita valor, período, categoria e destino inválidos', () => {
  assert.equal(validateRecurringIncome(income, profile.cards), '')
  const invalid: Partial<RecurringIncome>[] = [
    { amountCents: 0 },
    { amountCents: 1.25 },
    { amountCents: 1_000_000_000 },
    { count: 121 },
    { count: 0 },
    { activeCount: 0 },
    { activeCount: 4 },
    { firstDue: '2027-02-29' },
    { categoryId: 'shopping' },
    { accountId: 'outro' },
  ]
  for (const change of invalid)
    assert.ok(validateRecurringIncome({ ...income, ...change }, profile.cards))
})

test('editar, encerrar e excluir uma entrada preserva débitos de mesmo ID e outros perfis', () => {
  const before = usersReducer(initial, { type: 'saveDebit', debit })
  const saved = usersReducer(before, { type: 'saveRecurringIncome', income })
  const edited = usersReducer(saved, {
    type: 'saveRecurringIncome',
    income: { ...income, amountCents: 220000 },
  })
  const entries = edited.profiles[0].transactions
  assert.equal(entries.length, 6)
  assert.equal(new Set(entries.map((t) => t.id)).size, 6)
  assert.equal(entries[0].amountCents, 220000)
  assert.throws(() => usersReducer(edited, { type: 'removeTransaction', id: entries[0].id }))
  assert.throws(() =>
    usersReducer(edited, {
      type: 'saveTransaction',
      transaction: { ...entries[0], recurringIncomeId: undefined },
    }),
  )
  assert.throws(() => usersReducer(edited, { type: 'removeCard', id: 'card' }))
  const stopped = usersReducer(edited, {
    type: 'saveRecurringIncome',
    income: { ...edited.profiles[0].recurringIncomes[0], activeCount: 1 },
  })
  assert.deepEqual(stopped.profiles[0].transactions, [
    entries[0],
    ...before.profiles[0].transactions,
  ])
  assert.deepEqual(usersReducer(stopped, { type: 'removeRecurringIncome', id: income.id }), before)
})

test('importa somente a série e lê os recebimentos com os vínculos enviados pela API', () => {
  const transactions = seriesEntries(income)
  const encoded = encodeProfile({ ...profile, recurringIncomes: [income], transactions })
  assert.equal(encoded.lancamentos.length, 0)
  assert.equal(encoded.entradas_automaticas.length, 1)
  const loaded = decodeProfile({
    ...encoded,
    versao: 1,
    contas: [
      { ...encoded.cartoes[0], saldo_centavos: 0 },
      { id: walletId, nome: null, id_estampa: null, saldo_inicial_centavos: 0, saldo_centavos: 0 },
    ],
    lancamentos: transactions.map((t) => ({
      ...encodeTransaction(t),
      id_entrada_automatica: t.recurringIncomeId,
      numero_recebimento: t.installment,
    })),
  })
  assert.equal(loaded.transactions[1].installment, 2)
  assert.equal(loaded.transactions[1].method, 'pix')
  assert.equal(loaded.transactions[1].recurringIncomeId, income.id)
  assert.deepEqual(encodeProfile(loaded), encoded)
})

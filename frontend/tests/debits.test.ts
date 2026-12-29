import assert from 'node:assert/strict'
import test from 'node:test'
import { decodeProfile, encodeProfile, encodeTransaction } from '@/data/apiCodec'
import { debitSummary, incomeForMonth, installments, validateDebit } from '@/domain/debits'
import { dueDate } from '@/domain/series'
import { accountBalances, total } from '@/domain/ledger'
import { emptyLedger, walletId, type Debit, type Profile, type Transaction } from '@/domain/models'
import { usersReducer } from '@/domain/users'

const debit: Debit = {
  id: 'pc',
  description: 'Computador',
  categoryId: 'shopping',
  accountId: 'card',
  firstDue: '2027-01-31',
  totalCents: 100000,
  count: 9,
  activeCount: 9,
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

test('divide os centavos e volta ao dia original depois de um mês curto', () => {
  const entries = installments(debit)
  assert.equal(entries.length, 9)
  assert.equal(total(entries), debit.totalCents)
  assert.equal(entries[0].amountCents, 11112)
  assert.equal(entries[1].amountCents, 11111)
  assert.equal(entries[1].date, '2027-02-28')
  assert.equal(entries[2].date, '2027-03-31')
  assert.equal(entries[8].date, '2027-09-30')
  assert.equal(dueDate('2027-12-31', 3), '2028-02-29')
  assert.equal(dueDate('2027-12-31', 4), '2028-03-31')
})

test('rejeita parcelas impossíveis e contas de outro perfil', () => {
  assert.equal(validateDebit(debit, profile.cards), '')
  const invalid: Partial<Debit>[] = [
    { totalCents: 8 },
    { totalCents: 1_000_000_000 },
    { count: 121 },
    { count: 0 },
    { count: 9.3 },
    { activeCount: 0 },
    { activeCount: 10 },
    { categoryId: 'salary' },
    { accountId: 'outro' },
    { firstDue: '2027-02-29' },
    { firstDue: '2199-09-01' },
  ]
  for (const change of invalid) assert.ok(validateDebit({ ...debit, ...change }, profile.cards))
})

test('a previsão inclui as parcelas agendadas e o saldo muda quando elas vencem', () => {
  const saved = usersReducer(initial, { type: 'saveDebit', debit }).profiles[0]
  assert.equal(debitSummary(saved, '2027-01').committed, 11112)
  assert.equal(debitSummary(saved, '2027-10').committed, 0)
  assert.equal(accountBalances(saved, '2027-01-30').balance, 0)
  assert.equal(accountBalances(saved, '2027-01-31').accounts.get('card'), -11112)
  assert.equal(accountBalances(saved, '2027-02-28').balance, -22223)
  assert.equal(accountBalances(saved, '2027-09-30').balance, -100000)
})

test('renda vigora até o próximo ajuste, admite zero e preserva meses anteriores', () => {
  const jan = usersReducer(initial, { type: 'setIncome', month: '2027-01', incomeCents: 350000 })
  const mar = usersReducer(jan, { type: 'setIncome', month: '2027-03', incomeCents: 0 })
  const user = mar.profiles[0]
  assert.equal(incomeForMonth(user.monthlyIncomes, '2026-12'), undefined)
  assert.equal(debitSummary(user, '2027-02').remaining, 350000)
  assert.equal(debitSummary(user, '2027-03', debit).remaining, -11111)
  assert.equal(debitSummary(user, '2027-03', debit).share, undefined)
  assert.equal(accountBalances(user, '2027-03-31').balance, 0)
  assert.deepEqual(mar.profiles[1].monthlyIncomes, {})
  const undo = usersReducer(mar, { type: 'setIncome', month: '2027-03' })
  assert.equal(debitSummary(undo.profiles[0], '2028-04').income, 350000)
  assert.throws(() => usersReducer(mar, { type: 'setIncome', month: '2027-04', incomeCents: -100 }))
})

test('prévia troca a série atual sem duplicar salário, transferências ou outras despesas', () => {
  const common = { accountId: walletId, date: '2027-01-01' }
  const manual: Transaction[] = [
    { ...common, description: 'Salário', id: 'sal', categoryId: 'salary', amountCents: 300000 },
    { ...common, description: 'Mercado', id: 'tot', categoryId: 'market', amountCents: 19000 },
    {
      ...common,
      description: 'Transferência',
      id: 'tr',
      destinationId: 'card',
      amountCents: 45000,
    },
  ]
  const ledger = {
    ...profile,
    monthlyIncomes: { '2027-01': 300000 },
    transactions: [...manual, ...installments(debit)],
  }
  const summary = debitSummary(ledger, '2027-01', { ...debit, totalCents: 270000 })
  assert.equal(summary.committed, 30000)
  assert.equal(summary.share, 0.1)
  assert.equal(summary.afterDebits, 270000)
  assert.equal(summary.otherExpenses, 19000)
  assert.equal(summary.remaining, 251000)
  assert.equal(ledger.transactions.length, 12)
})

test('corrigir e cancelar mantém o histórico vinculado à compra e isolado por usuário', () => {
  const saved = usersReducer(initial, { type: 'saveDebit', debit })
  const edited = usersReducer(saved, { type: 'saveDebit', debit: { ...debit, totalCents: 180000 } })
  assert.equal(edited.profiles[0].transactions.length, 9)
  assert.equal(edited.profiles[0].debits.length, 1)
  const first = edited.profiles[0].transactions[0]
  assert.throws(() => usersReducer(edited, { type: 'removeTransaction', id: first.id }))
  assert.throws(() => usersReducer(edited, { type: 'saveTransaction', transaction: first }))
  assert.throws(() => usersReducer(edited, { type: 'removeCard', id: debit.accountId }))
  const stopped = usersReducer(edited, {
    type: 'saveDebit',
    debit: { ...edited.profiles[0].debits[0], activeCount: 2 },
  })
  assert.deepEqual(stopped.profiles[0].transactions, edited.profiles[0].transactions.slice(0, 2))
  assert.deepEqual(stopped.profiles[1], initial.profiles[1])
  assert.deepEqual(usersReducer(stopped, { type: 'removeDebit', id: debit.id }), initial)
})

test('importa a série uma vez e vincula as parcelas devolvidas pela API', () => {
  const entries = installments(debit)
  const encoded = encodeProfile({
    ...profile,
    debits: [debit],
    transactions: entries,
    monthlyIncomes: { '2027-01': 123400 },
  })
  assert.equal(encoded.lancamentos.length, 0)
  const loaded = decodeProfile({
    ...encoded,
    versao: 1,
    contas: [
      { ...encoded.cartoes[0], saldo_centavos: 0 },
      { id: walletId, nome: null, id_estampa: null, saldo_inicial_centavos: 0, saldo_centavos: 0 },
    ],
    lancamentos: entries.map((t) => ({
      ...encodeTransaction(t),
      id_debito: t.debitId,
      numero_parcela: t.installment,
    })),
  })
  assert.equal(loaded.transactions[8].installment, 9)
  assert.equal(debitSummary(loaded, '2027-09').remaining, 112289)
  assert.deepEqual(encodeProfile(loaded), encoded)
})

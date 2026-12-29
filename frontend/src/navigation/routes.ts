import type {
  Card,
  Debit,
  RecurringIncome,
  Series,
  Transaction,
  MovementType,
} from '@/domain/models'

export type Tab = 'home' | 'cards' | 'debits' | 'receipts' | 'list' | 'stats'

export type TransactionRoute = {
  name: 'transaction'
  entry?: Transaction
  type?: MovementType
  paymentId?: string
}

export type SheetRoute =
  | TransactionRoute
  | { name: 'balances' }
  | { name: 'profiles' }
  | { name: 'theme' }
  | { name: 'calendar' }
  | { name: 'income' }
  | { name: 'debit'; debit?: Debit }
  | { name: 'receipt'; income?: RecurringIncome }
  | { name: 'seriesDetails'; series: Series }
  | { name: 'card'; card?: Card }
  | { name: 'savings' }

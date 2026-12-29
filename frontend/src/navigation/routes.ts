import type { Card, Debit, Transaction, MovementType } from '@/domain/models'

export type Tab = 'home' | 'cards' | 'debits' | 'list' | 'stats'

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
  | { name: 'debitDetails'; debit: Debit }
  | { name: 'card'; card?: Card }
  | { name: 'savings' }

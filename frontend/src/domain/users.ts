import { removalError, validateEntry } from './ledger'
import { walletId } from './models'
import { installments, validateDebit } from './debits'
import { validateRecurringIncome } from './recurringIncome'
import { isAutomatic, seriesEntries, validMonth } from './series'
import { maxAmountCents } from './money'
import { isNameTaken } from './text'
import type {
  Card,
  Debit,
  UsersState,
  Ledger,
  Profile,
  RecurringIncome,
  SavingsPlan,
  ThemeId,
  Transaction,
} from './models'

export const initialUsers: UsersState = { activeId: null, profiles: [] }

export type UserAction =
  | { type: 'addProfile'; profile: Profile }
  | { type: 'restoreProfile'; profile: Profile; replace: boolean }
  | { type: 'selectProfile'; id: string }
  | { type: 'setOpening'; openingCents: number }
  | { type: 'setIncome'; month: string; incomeCents?: number }
  | { type: 'saveDebit'; debit: Debit }
  | { type: 'removeDebit'; id: string }
  | { type: 'saveRecurringIncome'; income: RecurringIncome }
  | { type: 'removeRecurringIncome'; id: string }
  | { type: 'renameProfile'; name: string }
  | { type: 'changeTheme'; themeId: ThemeId }
  | { type: 'saveCard'; card: Card }
  | { type: 'removeCard'; id: string }
  | { type: 'saveTransaction'; transaction: Transaction }
  | { type: 'removeTransaction'; id: string }
  | { type: 'setPlan'; month: string; plan?: SavingsPlan }
  | { type: 'replaceLedger'; ledger: Ledger }

function upsert<T extends { id: string }>(items: T[], entry: T) {
  if (items.some((item) => item.id === entry.id))
    return items.map((item) => (item.id === entry.id ? entry : item))
  return [entry, ...items]
}

type ProfileAction = Exclude<
  UserAction,
  { type: 'selectProfile' | 'addProfile' | 'restoreProfile' }
>

function updateProfile(profile: Profile, action: ProfileAction): Profile {
  switch (action.type) {
    case 'setIncome': {
      const { month, incomeCents } = action
      if (!validMonth(month)) throw new Error('Confira o mês da renda.')
      const monthlyIncomes = { ...profile.monthlyIncomes }
      if (incomeCents === undefined) delete monthlyIncomes[month]
      else {
        if (!Number.isInteger(incomeCents) || incomeCents < 0 || incomeCents > maxAmountCents)
          throw new Error('Confira a renda mensal.')
        monthlyIncomes[month] = incomeCents
      }
      return { ...profile, monthlyIncomes }
    }
    case 'saveDebit': {
      const { debit } = action
      const error = validateDebit(debit, profile.cards)
      if (error) throw new Error(error)
      const other = profile.transactions.filter((t) => t.debitId !== debit.id)
      return {
        ...profile,
        debits: upsert(profile.debits, debit),
        transactions: [...installments(debit), ...other],
      }
    }
    case 'removeDebit':
      return {
        ...profile,
        debits: profile.debits.filter((d) => d.id !== action.id),
        transactions: profile.transactions.filter((t) => t.debitId !== action.id),
      }
    case 'saveRecurringIncome': {
      const { income } = action
      const error = validateRecurringIncome(income, profile.cards)
      if (error) throw new Error(error)
      const other = profile.transactions.filter((t) => t.recurringIncomeId !== income.id)
      return {
        ...profile,
        recurringIncomes: upsert(profile.recurringIncomes, income),
        transactions: [...seriesEntries(income), ...other],
      }
    }
    case 'removeRecurringIncome':
      return {
        ...profile,
        recurringIncomes: profile.recurringIncomes.filter((item) => item.id !== action.id),
        transactions: profile.transactions.filter((t) => t.recurringIncomeId !== action.id),
      }
    case 'setOpening':
      return { ...profile, openingCents: action.openingCents }
    case 'renameProfile':
      return { ...profile, name: action.name }
    case 'changeTheme':
      return { ...profile, themeId: action.themeId }
    case 'saveCard':
      return { ...profile, cards: upsert(profile.cards, action.card) }
    case 'removeCard': {
      const error = removalError(profile, action.id)
      if (error) throw new Error(error)
      return {
        ...profile,
        cards: profile.cards.filter((card) => card.id !== action.id),
        transactions: profile.transactions.map((t) =>
          t.accountId === action.id ? { ...t, accountId: walletId } : t,
        ),
      }
    }
    case 'saveTransaction': {
      if (
        isAutomatic(action.transaction) ||
        profile.transactions.some((t) => t.id === action.transaction.id && isAutomatic(t))
      )
        throw new Error('Edite a série na aba Entradas ou Débitos.')
      const error = validateEntry(action.transaction, profile.cards)
      if (error) throw new Error(error)
      return { ...profile, transactions: upsert(profile.transactions, action.transaction) }
    }
    case 'removeTransaction':
      if (profile.transactions.some((t) => t.id === action.id && isAutomatic(t)))
        throw new Error('Exclua a série na aba Entradas ou Débitos.')
      return { ...profile, transactions: profile.transactions.filter((t) => t.id !== action.id) }
    case 'setPlan': {
      const plans = { ...profile.plans }
      if (action.plan) plans[action.month] = action.plan
      else delete plans[action.month]
      const transactions = profile.transactions.map((t) =>
        t.billPlanId &&
        t.billPlanId === profile.plans[action.month]?.id &&
        t.billPlanId !== action.plan?.id
          ? { ...t, billPlanId: undefined }
          : t,
      )
      return { ...profile, plans, transactions }
    }
    case 'replaceLedger':
      return { ...profile, ...action.ledger }
  }
}

export function usersReducer(users: UsersState, action: UserAction): UsersState {
  if (action.type === 'restoreProfile') {
    const { profile, replace } = action
    const existing = users.profiles.some((p) => p.id === profile.id)
    if (replace !== existing) throw new Error('Confira o perfil antes de restaurar o backup.')
    if (!profile.name.trim() || isNameTaken(users.profiles, profile.name, profile.id))
      throw new Error('Escolha outro nome para este perfil.')
    return { activeId: profile.id, profiles: upsert(users.profiles, profile) }
  }
  if (action.type === 'addProfile')
    return { activeId: action.profile.id, profiles: [...users.profiles, action.profile] }
  if (action.type === 'selectProfile') {
    if (!users.profiles.some((p) => p.id === action.id)) return users
    return { ...users, activeId: action.id }
  }
  return {
    ...users,
    profiles: users.profiles.map((p) => (p.id === users.activeId ? updateProfile(p, action) : p)),
  }
}

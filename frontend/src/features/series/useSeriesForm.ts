import { useState } from 'react'
import { categories } from '@/domain/categories'
import { defaultDay, monthOf } from '@/domain/dates'
import { validateDebit } from '@/domain/debits'
import { createId, walletId, type Debit, type RecurringIncome, type Series } from '@/domain/models'
import { editableAmount, parseCents } from '@/domain/money'
import { validateRecurringIncome } from '@/domain/recurringIncome'
import { useUsers } from '@/state/UsersProvider'
import { useWorkspace } from '@/state/WorkspaceProvider'

export type EditorProps =
  { kind: 'expense'; current?: Debit } | { kind: 'income'; current?: RecurringIncome }

export function useSeriesForm({ kind, current }: EditorProps) {
  const { profile, month, today, changeMonth, close } = useWorkspace()
  const { saving, dispatch } = useUsers()
  const incoming = kind === 'income'
  const [id] = useState(() => current?.id ?? createId())
  const [description, setDescription] = useState(current?.description ?? '')
  const [purchase, setPurchase] = useState(
    !incoming && current ? editableAmount(current.totalCents) : '',
  )
  const [payment, setPayment] = useState(
    incoming && current ? editableAmount(current.amountCents) : '',
  )
  const [monthly, setMonthly] = useState(incoming)
  const [quantity, setQuantity] = useState(current ? String(current.count) : incoming ? '12' : '')
  const [categoryId, setCategory] = useState(
    current?.categoryId ?? (incoming ? 'salary' : 'shopping'),
  )
  const [accountId, setAccount] = useState(current?.accountId ?? walletId)
  const [method, setMethod] = useState(incoming ? current?.method : undefined)
  const [firstDue, setDate] = useState(current?.firstDue ?? defaultDay(month, today))
  const [submitted, setSubmitted] = useState(false)
  const count = /^\d{1,3}$/.test(quantity) ? Number(quantity) : 0
  const amount = monthly ? payment : purchase
  const cents = parseCents(amount) ?? 0
  const stopped = current && current.activeCount < current.count
  const base = {
    id,
    description: description.trim() || (incoming ? categories[categoryId].label : ''),
    accountId,
    categoryId,
    firstDue,
    count,
    activeCount: stopped ? Math.min(current.activeCount, count) : count,
  }
  const draft: Series = incoming
    ? { ...base, amountCents: cents, method }
    : { ...base, totalCents: monthly ? cents * count : cents }
  const error =
    'amountCents' in draft
      ? validateRecurringIncome(draft, profile.cards)
      : validateDebit(draft, profile.cards)

  async function save() {
    setSubmitted(true)
    if (error) return
    const saved =
      'amountCents' in draft
        ? await dispatch({ type: 'saveRecurringIncome', income: draft })
        : await dispatch({ type: 'saveDebit', debit: draft })
    if (!saved) return
    if (!current || current.firstDue !== firstDue) changeMonth(monthOf(firstDue))
    else close()
  }

  function changeMode(perMonth: boolean) {
    setMonthly(perMonth)
    setSubmitted(false)
  }

  return {
    incoming,
    draft,
    description,
    setDescription,
    amount,
    setAmount: monthly ? setPayment : setPurchase,
    monthly,
    changeMode,
    quantity,
    setQuantity,
    setCategory,
    setAccount,
    method,
    setMethod,
    setDate,
    stopped,
    error: submitted ? error : '',
    save,
    saving,
  }
}

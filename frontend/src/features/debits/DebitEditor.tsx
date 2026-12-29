import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Button, Tap } from '@/components/Button'
import { AmountField, ErrorMessage, Field } from '@/components/Fields'
import { Icon } from '@/components/Icon'
import { Sheet } from '@/components/Sheet'
import { Typography } from '@/components/Typography'
import { defaultDay, displayDate, monthOf } from '@/domain/dates'
import { validateDebit, validateSchedule } from '@/domain/debits'
import { createId, walletId, type Debit } from '@/domain/models'
import { editableAmount, parseCents } from '@/domain/money'
import { Calendar } from '@/features/calendar/Calendar'
import { AccountChoices } from '@/features/transactions/AccountChoices'
import { ExpenseCategory } from '@/features/transactions/EntryChoices'
import { useUsers } from '@/state/UsersProvider'
import { useWorkspace } from '@/state/WorkspaceProvider'
import { useTheme } from '@/theme/ThemeProvider'
import { DebitPreview } from './DebitPreview'

export function DebitEditor({ debit }: { debit?: Debit }) {
  const { profile, month, today, changeMonth, open, close } = useWorkspace()
  const { saving, dispatch } = useUsers()
  const { colors } = useTheme()
  const [id] = useState(() => debit?.id ?? createId())
  const [description, setDescription] = useState(debit?.description ?? '')
  const [purchaseAmount, setPurchaseAmount] = useState(
    debit ? editableAmount(debit.totalCents) : '',
  )
  const [paymentAmount, setPaymentAmount] = useState('')
  const [monthly, setMonthly] = useState(false)
  const [quantity, setQuantity] = useState(debit ? String(debit.count) : '')
  const [categoryId, setCategory] = useState(debit?.categoryId ?? 'shopping')
  const [accountId, setAccount] = useState(debit?.accountId ?? walletId)
  const [firstDue, setDate] = useState(debit?.firstDue ?? defaultDay(month, today))
  const [cursor, setCursor] = useState<string>()
  const [submitted, setSubmitted] = useState(false)
  const count = /^\d{1,3}$/.test(quantity) ? Number(quantity) : 0
  const amount = monthly ? paymentAmount : purchaseAmount
  const cents = parseCents(amount) ?? 0
  const totalCents = monthly ? cents * count : cents
  const stopped = debit && debit.activeCount < debit.count
  const activeCount = stopped ? Math.min(debit.activeCount, count) : count
  const draft: Debit = {
    id,
    description: description.trim(),
    accountId,
    categoryId,
    firstDue,
    totalCents,
    count,
    activeCount,
  }
  const error = validateDebit(draft, profile.cards)
  const preview = !validateSchedule(draft)

  async function save() {
    setSubmitted(true)
    if (error) return
    if (await dispatch({ type: 'saveDebit', debit: draft })) {
      if (!debit || debit.firstDue !== firstDue) changeMonth(monthOf(firstDue))
      else close()
    }
  }

  if (cursor)
    return (
      <Sheet title="Primeiro vencimento" onBack={() => setCursor(undefined)}>
        <Calendar
          month={cursor}
          selected={firstDue}
          onMonthChange={setCursor}
          onDay={(date) => {
            setDate(date)
            setCursor(undefined)
          }}
        />
      </Sheet>
    )
  return (
    <Sheet
      title={debit ? 'Editar débito' : 'Novo débito'}
      onBack={debit ? () => open({ name: 'debitDetails', debit }) : undefined}
    >
      <Field
        label="Descrição"
        value={description}
        onChangeText={setDescription}
        maxLength={60}
        placeholder="Ex. Computador"
      />
      <View style={[styles.switch, { backgroundColor: colors.soft }]}>
        {[false, true].map((perMonth) => (
          <Tap
            key={String(perMonth)}
            accessibilityLabel={perMonth ? 'Valor por mês' : 'Valor total'}
            onPress={() => {
              if (perMonth === monthly) return
              setMonthly(perMonth)
              setSubmitted(false)
            }}
            accessibilityState={{ selected: monthly === perMonth }}
            style={[
              styles.option,
              monthly === perMonth && {
                backgroundColor: colors.surface,
                borderColor: colors.surfaceEdge,
              },
            ]}
          >
            <Typography variant="label" fit>
              {perMonth ? 'Valor por mês' : 'Valor total'}
            </Typography>
          </Tap>
        ))}
      </View>
      <View style={styles.numbers}>
        <View style={styles.amount}>
          <AmountField
            label={monthly ? 'Valor mensal' : 'Total da compra'}
            compact
            value={amount}
            onChangeText={monthly ? setPaymentAmount : setPurchaseAmount}
          />
        </View>
        <View style={styles.count}>
          <Field
            label={monthly ? 'Meses' : 'Parcelas'}
            value={quantity}
            onChangeText={setQuantity}
            keyboardType="number-pad"
            maxLength={3}
            placeholder="Ex. 9"
          />
        </View>
      </View>
      <View style={styles.date}>
        <Typography variant="label">Primeiro vencimento</Typography>
        <Tap
          accessibilityLabel={'Primeiro vencimento, ' + displayDate(firstDue)}
          style={[styles.dateField, { backgroundColor: colors.surface, borderColor: colors.line }]}
          onPress={() => setCursor(monthOf(firstDue))}
        >
          <Typography variant="bold">{displayDate(firstDue)}</Typography>
          <Icon name="cal" size={18} />
        </Tap>
      </View>
      {preview ? (
        <DebitPreview debit={draft} />
      ) : (
        <Typography variant="caption">
          Escolha de 1 a 120 meses. A saída será registrada no saldo a cada vencimento.
        </Typography>
      )}
      <ExpenseCategory selected={categoryId} onChange={setCategory} />
      <AccountChoices label="Conta do débito" selected={accountId} onChange={setAccount} />
      {debit && (
        <Typography variant="caption">
          A correção recalcula toda a série, inclusive as parcelas já lançadas.
          {stopped ? ' As parcelas canceladas continuam fora do extrato.' : ''}
        </Typography>
      )}
      <ErrorMessage message={submitted ? error : ''} />
      <Button
        title={debit ? 'Salvar alterações' : 'Salvar débito'}
        disabled={saving}
        onPress={save}
      />
    </Sheet>
  )
}

const styles = StyleSheet.create({
  switch: { flexDirection: 'row', padding: 4, borderRadius: 15, gap: 4 },
  option: { flex: 1, minHeight: 35, borderRadius: 12, borderWidth: 1, borderColor: 'transparent' },
  numbers: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  amount: { flex: 1 },
  count: { width: '31%' },
  date: { gap: 6 },
  dateField: {
    flexDirection: 'row',
    minHeight: 46,
    borderWidth: 1.4,
    borderRadius: 14,
    paddingHorizontal: 13,
    justifyContent: 'space-between',
  },
})

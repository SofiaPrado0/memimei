import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Button, Tap } from '@/components/Button'
import { AmountField, ErrorMessage, Field } from '@/components/Fields'
import { Icon } from '@/components/Icon'
import { Sheet } from '@/components/Sheet'
import { Typography } from '@/components/Typography'
import { categories } from '@/domain/categories'
import { displayDate, monthOf } from '@/domain/dates'
import { validateSchedule } from '@/domain/debits'
import type { Series } from '@/domain/models'
import { validatePeriod } from '@/domain/series'
import { DebitPreview } from '@/features/debits/DebitPreview'
import { ReceiptPreview } from '@/features/receipts/ReceiptPreview'
import { Calendar } from '@/features/calendar/Calendar'
import { AccountChoices, MethodChoices } from '@/features/transactions/AccountChoices'
import { EntryCategory } from '@/features/transactions/EntryChoices'
import { useWorkspace } from '@/state/WorkspaceProvider'
import { useTheme } from '@/theme/ThemeProvider'
import { useSeriesForm, type EditorProps } from './useSeriesForm'

function SeriesPreview({ draft }: { draft: Series }) {
  if ('amountCents' in draft) {
    if (draft.amountCents > 0 && !validatePeriod(draft)) return <ReceiptPreview income={draft} />
    return (
      <Typography variant="caption">
        Agende o mesmo valor todo mês, por um período de 1 a 120 meses.
      </Typography>
    )
  }
  if (!validateSchedule(draft)) return <DebitPreview debit={draft} />
  return (
    <Typography variant="caption">
      Escolha de 1 a 120 meses. A saída será registrada no saldo a cada vencimento.
    </Typography>
  )
}

export function SeriesEditor(props: EditorProps) {
  const { current, kind } = props
  const { open } = useWorkspace()
  const { colors } = useTheme()
  const [cursor, setCursor] = useState<string>()
  const form = useSeriesForm(props)
  const { incoming, draft, monthly } = form
  const { firstDue, categoryId, accountId } = draft
  const dateLabel = incoming ? 'Primeiro recebimento' : 'Primeiro vencimento'
  const newTitle = incoming ? 'Nova entrada automática' : 'Novo débito'
  const editTitle = incoming ? 'Editar entrada' : 'Editar débito'
  const title = current ? editTitle : newTitle

  if (cursor)
    return (
      <Sheet title={dateLabel} onBack={() => setCursor(undefined)}>
        <Calendar
          month={cursor}
          selected={firstDue}
          onMonthChange={setCursor}
          onDay={(date) => {
            form.setDate(date)
            setCursor(undefined)
          }}
        />
      </Sheet>
    )
  return (
    <Sheet
      title={title}
      onBack={current ? () => open({ name: 'seriesDetails', series: current }) : undefined}
    >
      <Field
        label={incoming ? 'Descrição (opcional)' : 'Descrição'}
        value={form.description}
        onChangeText={form.setDescription}
        maxLength={60}
        placeholder={incoming ? categories[categoryId].label : 'Ex. Computador'}
      />
      {!incoming && (
        <View style={[styles.switch, { backgroundColor: colors.soft }]}>
          {[false, true].map((perMonth) => (
            <Tap
              key={String(perMonth)}
              accessibilityLabel={perMonth ? 'Valor por mês' : 'Valor total'}
              onPress={() => form.changeMode(perMonth)}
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
      )}
      <View style={styles.numbers}>
        <View style={styles.amount}>
          <AmountField
            label={monthly ? 'Valor mensal' : 'Total da compra'}
            compact
            value={form.amount}
            onChangeText={form.setAmount}
          />
        </View>
        <View style={styles.count}>
          <Field
            label={monthly ? 'Meses' : 'Parcelas'}
            value={form.quantity}
            onChangeText={form.setQuantity}
            keyboardType="number-pad"
            maxLength={3}
            placeholder="Ex. 9"
          />
        </View>
      </View>
      <View style={styles.date}>
        <Typography variant="label">{dateLabel}</Typography>
        <Tap
          accessibilityLabel={dateLabel + ', ' + displayDate(firstDue)}
          style={[styles.dateField, { backgroundColor: colors.surface, borderColor: colors.line }]}
          onPress={() => setCursor(monthOf(firstDue))}
        >
          <Typography variant="bold">{displayDate(firstDue)}</Typography>
          <Icon name="cal" size={18} />
        </Tap>
      </View>
      <SeriesPreview draft={draft} />
      <EntryCategory type={kind} selected={categoryId} onChange={form.setCategory} />
      <AccountChoices
        label={incoming ? 'Conta de destino' : 'Conta do débito'}
        selected={accountId}
        onChange={form.setAccount}
      />
      {incoming && <MethodChoices incoming selected={form.method} onChange={form.setMethod} />}
      {current && (
        <Typography variant="caption">
          A correção recalcula toda a série, inclusive os lançamentos anteriores.
          {form.stopped ? ' Os lançamentos cancelados continuam fora do extrato.' : ''}
        </Typography>
      )}
      <ErrorMessage message={form.error} />
      <Button
        title={current ? 'Salvar alterações' : incoming ? 'Salvar entrada' : 'Salvar débito'}
        disabled={form.saving}
        onPress={form.save}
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

import { StyleSheet, View } from 'react-native'
import { Typography } from '@/components/Typography'
import { displayDate, monthOf, monthName } from '@/domain/dates'
import { debitSummary, installments } from '@/domain/debits'
import { total } from '@/domain/ledger'
import type { Debit } from '@/domain/models'
import { useWorkspace } from '@/state/WorkspaceProvider'
import { useTheme } from '@/theme/ThemeProvider'

export function DebitPreview({ debit }: { debit: Debit }) {
  const { colors } = useTheme()
  const { profile, money, hidden } = useWorkspace()
  const payments = installments(debit)
  const first = payments[0]
  const last = payments[payments.length - 1]
  const month = monthOf(debit.firstDue)
  const { remaining } = debitSummary(profile, month, debit)
  const extra = Math.min(debit.totalCents % debit.count, payments.length)
  const amounts =
    extra && extra < payments.length
      ? extra +
        '× de ' +
        money(first.amountCents) +
        ' + ' +
        (payments.length - extra) +
        '× de ' +
        money(last.amountCents)
      : payments.length + '× de ' + money(first.amountCents)
  return (
    <View style={[styles.note, { backgroundColor: colors.soft }]}>
      <Typography variant="bold">{amounts}</Typography>
      <Typography variant="caption" color={colors.ink}>
        {debit.activeCount < debit.count ? 'Total mantido' : 'Total'} {money(total(payments))} · Até{' '}
        {displayDate(last.date)}
      </Typography>
      {remaining !== undefined && !hidden && (
        <Typography variant="label" color={remaining < 0 ? colors.danger : colors.green}>
          {remaining < 0 ? 'Faltariam ' : 'Sobrariam '}
          {money(Math.abs(remaining))} em {monthName(month).toLowerCase()}
        </Typography>
      )}
    </View>
  )
}

const styles = StyleSheet.create({ note: { borderRadius: 15, padding: 13, gap: 4 } })

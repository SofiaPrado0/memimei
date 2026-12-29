import { StyleSheet, View } from 'react-native'
import { Typography } from '@/components/Typography'
import { displayDate } from '@/domain/dates'
import type { RecurringIncome } from '@/domain/models'
import { dueDate } from '@/domain/series'
import { useWorkspace } from '@/state/WorkspaceProvider'
import { useTheme } from '@/theme/ThemeProvider'

export function ReceiptPreview({ income }: { income: RecurringIncome }) {
  const { colors } = useTheme()
  const { money, profile } = useWorkspace()
  const { firstDue, amountCents, activeCount } = income
  const last = dueDate(firstDue, activeCount)
  const duplicate = profile.transactions.some(
    (item) =>
      item.recurringIncomeId !== income.id &&
      item.categoryId === income.categoryId &&
      item.accountId === income.accountId &&
      item.date === firstDue &&
      item.amountCents === amountCents,
  )
  return (
    <View style={[styles.note, { backgroundColor: colors.soft }]}>
      <Typography variant="bold">
        {activeCount}× de {money(amountCents)} · Até {displayDate(last)}
      </Typography>
      <Typography variant="caption" color={colors.ink}>
        Total de {money(amountCents * activeCount)}. O saldo aumenta em cada data de recebimento.
      </Typography>
      {duplicate && (
        <Typography variant="label" color={colors.danger}>
          Já existe uma entrada igual na primeira data. Confira para evitar duplicidade.
        </Typography>
      )}
    </View>
  )
}

const styles = StyleSheet.create({ note: { borderRadius: 15, padding: 13, gap: 4 } })

import { View, StyleSheet } from 'react-native'
import { SeriesCard } from '@/features/series/SeriesCard'
import { Tap } from '@/components/Button'
import { Icon } from '@/components/Icon'
import { ProgressBar } from '@/components/ProgressBar'
import { Typography } from '@/components/Typography'
import type { debitSummary } from '@/domain/debits'
import { useWorkspace } from '@/state/WorkspaceProvider'
import { useTheme } from '@/theme/ThemeProvider'

export function IncomeCard({ summary }: { summary: ReturnType<typeof debitSummary> }) {
  const { colors } = useTheme()
  const { open, money, hidden } = useWorkspace()
  const { income, committed, share, afterDebits, remaining, otherExpenses } = summary
  const missing = income === undefined
  const editLabel = missing || summary.fromReceipts ? 'Definir renda' : 'Editar renda'
  const overspent = remaining !== undefined && remaining < 0
  return (
    <SeriesCard
      label="Renda mensal"
      amount={income}
      detail={
        <Tap
          accessibilityLabel={editLabel}
          style={styles.edit}
          onPress={() => open({ name: 'income' })}
        >
          <Typography variant="label" color={colors.strong}>
            {editLabel}
          </Typography>
          <Icon name="edit" size={14} color={colors.strong} />
        </Tap>
      }
    >
      {summary.fromReceipts && (
        <Typography variant="caption">Renda calculada pelas entradas automáticas.</Typography>
      )}
      <View style={styles.row}>
        <Typography variant="label">Débitos do mês</Typography>
        <Typography variant="amount" fit>
          {money(committed)}
        </Typography>
      </View>
      {!hidden && share !== undefined && (
        <>
          <ProgressBar fraction={share} color={share > 1 ? colors.danger : colors.accent} />
          <Typography variant="caption">
            {(share * 100).toFixed(1).replace('.', ',')}% da renda comprometida
          </Typography>
        </>
      )}
      {afterDebits === undefined || remaining === undefined ? (
        <Typography variant="caption">
          Defina a renda para ver quanto sobra depois das parcelas e dos outros gastos.
        </Typography>
      ) : (
        <>
          <View style={styles.row}>
            <Typography variant="caption">Após os débitos</Typography>
            <Typography variant="bold">{money(afterDebits)}</Typography>
          </View>
          <View style={styles.row}>
            <Typography variant="caption">Outras saídas</Typography>
            <Typography variant="bold">{money(otherExpenses)}</Typography>
          </View>
          <View style={[styles.row, styles.net, { borderColor: colors.line }]}>
            <Typography variant="bold">
              {!hidden && overspent ? 'Falta no mês' : 'Sobra prevista'}
            </Typography>
            <Typography
              variant="amount"
              color={hidden ? colors.ink : overspent ? colors.danger : colors.green}
              fit
            >
              {money(Math.abs(remaining))}
            </Typography>
          </View>
        </>
      )}
    </SeriesCard>
  )
}

const styles = StyleSheet.create({
  edit: { flexDirection: 'row', gap: 6, minHeight: 26 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  net: { paddingTop: 9, borderTopWidth: 1, marginTop: 2 },
})

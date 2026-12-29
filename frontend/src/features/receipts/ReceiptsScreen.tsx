import { StyleSheet, View } from 'react-native'
import { Button } from '@/components/Button'
import { Icon } from '@/components/Icon'
import { ProgressBar } from '@/components/ProgressBar'
import { SectionTitle } from '@/components/SectionTitle'
import { Typography } from '@/components/Typography'
import { displayDate } from '@/domain/dates'
import { receiptSummary } from '@/domain/recurringIncome'
import { SeriesCard } from '@/features/series/SeriesCard'
import { SeriesList } from '@/features/series/SeriesList'
import { useWorkspace } from '@/state/WorkspaceProvider'
import { useTheme } from '@/theme/ThemeProvider'

export function ReceiptsScreen() {
  const { entries, today, money, hidden, open } = useWorkspace()
  const { colors } = useTheme()
  const { automatic, scheduled, posted, pending } = receiptSummary(entries, today)
  const next = automatic.find((t) => t.date > today)
  const count = automatic.length
  return (
    <>
      <SectionTitle title="Entradas automáticas" large />
      <SeriesCard
        label="Total do mês"
        amount={scheduled}
        detail={
          <Typography variant="caption" color={colors.ink}>
            {count === 1 ? '1 recebimento' : count + ' recebimentos'}
          </Typography>
        }
      >
        <View style={styles.row}>
          <View style={styles.column}>
            <View style={styles.label}>
              <Icon name="check" color={colors.green} size={16} />
              <Typography variant="small" color={colors.ink}>
                Recebido
              </Typography>
            </View>
            <Typography variant="amount" fit color={colors.green}>
              {money(posted)}
            </Typography>
          </View>
          <View style={[styles.column, styles.right, { borderLeftColor: colors.line }]}>
            <View style={styles.label}>
              <Icon name="cal" color={colors.strong} size={15} />
              <Typography variant="small" color={colors.ink}>
                A receber
              </Typography>
            </View>
            <Typography variant="amount" fit>
              {money(pending)}
            </Typography>
          </View>
        </View>
        {!hidden && scheduled > 0 && (
          <ProgressBar fraction={posted / scheduled} color={colors.green} />
        )}
        <Typography variant="caption" numberOfLines={2}>
          {next
            ? 'Próxima entrada em ' + displayDate(next.date) + ' · ' + next.description
            : count
              ? 'Você já recebeu todas as entradas automáticas deste mês.'
              : 'O saldo é atualizado na data de cada recebimento.'}
        </Typography>
      </SeriesCard>
      <Button
        title="Nova entrada automática"
        icon="plus"
        onPress={() => open({ name: 'receipt' })}
      />
      <SeriesList kind="income" entries={automatic} />
    </>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', marginBottom: 4 },
  column: { flex: 1, gap: 4 },
  label: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  right: { borderLeftWidth: 1, paddingLeft: 16 },
})

import { StyleSheet, View } from 'react-native'
import { Tap } from '@/components/Button'
import { Icon } from '@/components/Icon'
import { SectionTitle } from '@/components/SectionTitle'
import { Typography } from '@/components/Typography'
import type { EntryType } from '@/domain/categories'
import { monthLabel, monthOf } from '@/domain/dates'
import { debitSummary } from '@/domain/debits'
import { useWorkspace } from '@/state/WorkspaceProvider'
import { useTheme } from '@/theme/ThemeProvider'

export function UpcomingMonths({ kind }: { kind: EntryType }) {
  const { profile, month, changeMonth, money, hidden } = useWorkspace()
  const { colors } = useTheme()
  const incoming = kind === 'income'
  const label = incoming ? 'entradas' : 'débitos'
  const months = new Set(
    profile.transactions
      .filter((t) => (incoming ? t.recurringIncomeId : t.debitId) && monthOf(t.date) > month)
      .map((t) => monthOf(t.date)),
  )
  if (!months.size) return null
  return (
    <View style={styles.section}>
      <SectionTitle title="Próximos meses" sticker="second" />
      <View style={[styles.panel, { backgroundColor: colors.panel, borderColor: colors.line }]}>
        {Array.from(months)
          .sort()
          .slice(0, 3)
          .map((next, i) => {
            const { committed, remaining, scheduledIncome } = debitSummary(profile, next)
            const deficit = !hidden && remaining !== undefined && remaining < 0
            return (
              <Tap
                key={next}
                onPress={() => changeMonth(next)}
                accessibilityLabel={'Ver ' + label + ' de ' + monthLabel(next)}
                style={[styles.row, { borderColor: colors.line, borderTopWidth: i ? 1 : 0 }]}
              >
                <View style={styles.info}>
                  <Typography variant="bold">{monthLabel(next)}</Typography>
                  <Typography variant="small">
                    {money(incoming ? scheduledIncome : committed)} em {label}
                  </Typography>
                </View>
                {remaining !== undefined && (
                  <View style={styles.amount}>
                    <Typography variant="small">
                      {deficit ? 'Falta no mês' : 'Sobra prevista'}
                    </Typography>
                    <Typography variant="bold" color={deficit ? colors.danger : colors.ink}>
                      {money(Math.abs(remaining))}
                    </Typography>
                  </View>
                )}
                <Icon name="next" size={15} />
              </Tap>
            )
          })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  panel: { paddingHorizontal: 12, borderWidth: 1, borderRadius: 18 },
  row: { flexDirection: 'row', gap: 7, minHeight: 63, paddingVertical: 8 },
  info: { flex: 1, gap: 2 },
  amount: { alignItems: 'flex-end', gap: 2, maxWidth: '45%' },
})

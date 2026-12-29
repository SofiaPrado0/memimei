import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Tap } from '@/components/Button'
import { Icon } from '@/components/Icon'
import { Typography } from '@/components/Typography'
import type { EntryType } from '@/domain/categories'
import { displayDate, monthName } from '@/domain/dates'
import { accountName } from '@/domain/ledger'
import { dueDate } from '@/domain/series'
import type { Series, Transaction } from '@/domain/models'
import { CategoryBadge } from '@/features/transactions/CategoryBadge'
import { useWorkspace } from '@/state/WorkspaceProvider'
import { useTheme } from '@/theme/ThemeProvider'
import { UpcomingMonths } from './UpcomingMonths'

function seriesStatus(series: Series, today: string) {
  const incoming = 'amountCents' in series
  if (series.activeCount < series.count) return incoming ? 'Encerrada' : 'Encerrado'
  if (dueDate(series.firstDue, series.count) <= today) return incoming ? 'Concluída' : 'Concluído'
  if (series.firstDue > today) return incoming ? 'Agendada' : 'Agendado'
  return 'Em andamento'
}

function entryStatus(entry: Transaction, today: string) {
  const posted = entry.date <= today
  if (entry.recurringIncomeId) return posted ? 'Recebida' : 'Prevista'
  return posted ? 'Lançado' : 'Vence'
}

function SeriesRow({ series, entry }: { series: Series; entry?: Transaction }) {
  const { colors } = useTheme()
  const { profile, money, today, open } = useWorkspace()
  const incoming = 'amountCents' in series
  const date = entry
    ? entryStatus(entry, today) + ' ' + displayDate(entry.date).slice(0, 5)
    : seriesStatus(series, today)
  const amount = incoming ? series.amountCents : series.totalCents
  const unit = incoming ? 'Mês ' : 'Parcela '
  const period = incoming ? 'Por mês' : 'Total em ' + series.count + '×'
  return (
    <Tap
      style={[styles.item, { borderBottomColor: colors.line }]}
      onPress={() => open({ name: 'seriesDetails', series })}
      accessibilityLabel={
        (incoming ? 'Ver entrada automática ' : 'Ver débito ') + series.description
      }
    >
      <CategoryBadge id={series.categoryId} size={39} />
      <View style={styles.description}>
        <Typography variant="bold" numberOfLines={1}>
          {series.description}
        </Typography>
        <Typography variant="small" numberOfLines={2}>
          {date} · {accountName(series.accountId, profile.cards)}
        </Typography>
      </View>
      <View style={styles.amount}>
        <Typography variant="amount" fit color={incoming ? colors.green : colors.ink}>
          {money(entry?.amountCents ?? amount)}
        </Typography>
        <Typography variant="small">
          {entry ? unit + entry.installment + '/' + series.count : period}
        </Typography>
      </View>
      <Icon name="next" size={15} />
    </Tap>
  )
}

export function SeriesList({ kind, entries }: { kind: EntryType; entries: Transaction[] }) {
  const { colors } = useTheme()
  const { month, profile } = useWorkspace()
  const [all, setAll] = useState(false)
  const incoming = kind === 'income'
  const series: Series[] = incoming ? profile.recurringIncomes : profile.debits
  const byId = new Map(series.map((s) => [s.id, s]))
  const empty = all ? !series.length : !entries.length
  const allLabel = incoming ? 'Todas as entradas' : 'Todos os débitos'
  const emptyAll = incoming ? 'Nenhuma entrada automática' : 'Nenhum débito cadastrado'
  const emptyMonth = incoming ? 'Sem entradas automáticas neste mês' : 'Sem débitos neste mês'
  return (
    <>
      <View>
        <View style={[styles.tabs, { backgroundColor: colors.soft }]}>
          {[monthName(month), allLabel].map((label, index) => {
            const selected = all === (index === 1)
            return (
              <Tap
                key={label}
                accessibilityLabel={label}
                accessibilityState={{ selected }}
                onPress={() => setAll(index === 1)}
                style={[
                  styles.tab,
                  selected && { backgroundColor: colors.surface, borderColor: colors.surfaceEdge },
                ]}
              >
                <Typography fit variant="label">
                  {label}
                </Typography>
              </Tap>
            )
          })}
        </View>
        {empty ? (
          <View style={styles.empty}>
            <Typography variant="display" center>
              {all ? emptyAll : emptyMonth}
            </Typography>
            <Typography variant="caption" center>
              {incoming
                ? 'Agende seu salário, um freela fixo ou outro valor que você recebe todo mês.'
                : 'Cadastre uma compra parcelada ou uma cobrança mensal. Cada parcela entra no saldo no vencimento.'}
            </Typography>
          </View>
        ) : all ? (
          series.map((item) => <SeriesRow key={item.id} series={item} />)
        ) : (
          entries.map((entry) => {
            const id = incoming ? entry.recurringIncomeId : entry.debitId
            const item = id && byId.get(id)
            return item && <SeriesRow key={entry.id} series={item} entry={entry} />
          })
        )}
      </View>
      {!all && <UpcomingMonths kind={kind} />}
    </>
  )
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', padding: 4, borderRadius: 16, gap: 4 },
  tab: { flex: 1, borderRadius: 12, minHeight: 36, borderWidth: 1, borderColor: 'transparent' },
  item: { flexDirection: 'row', gap: 8, minHeight: 72, borderBottomWidth: 1 },
  description: { flex: 1, gap: 3 },
  amount: { alignItems: 'flex-end', gap: 3, maxWidth: '39%' },
  empty: { paddingVertical: 22, paddingHorizontal: 8, gap: 7 },
})

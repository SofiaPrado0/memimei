import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Button, Tap } from '@/components/Button'
import { Icon } from '@/components/Icon'
import { SectionTitle } from '@/components/SectionTitle'
import { Typography } from '@/components/Typography'
import { debitSummary, dueDate } from '@/domain/debits'
import { displayDate, monthName } from '@/domain/dates'
import { accountName } from '@/domain/ledger'
import type { Debit, Transaction } from '@/domain/models'
import { CategoryBadge } from '@/features/transactions/CategoryBadge'
import { useWorkspace } from '@/state/WorkspaceProvider'
import { useTheme } from '@/theme/ThemeProvider'
import { IncomeCard } from './IncomeCard'
import { UpcomingDebits } from './UpcomingDebits'

function DebitRow({ debit, entry }: { debit: Debit; entry?: Transaction }) {
  const { colors } = useTheme()
  const { profile, money, today, open } = useWorkspace()
  const canceled = debit.activeCount < debit.count
  const finished = dueDate(debit.firstDue, debit.count) <= today
  const status = canceled
    ? 'Encerrado'
    : finished
      ? 'Concluído'
      : debit.firstDue > today
        ? 'Agendado'
        : 'Em andamento'
  const date = entry && displayDate(entry.date).slice(0, 5)
  return (
    <Tap
      style={[styles.item, { borderBottomColor: colors.line }]}
      onPress={() => open({ name: 'debitDetails', debit })}
      accessibilityLabel={'Ver débito ' + debit.description}
    >
      <CategoryBadge id={debit.categoryId} size={39} />
      <View style={styles.description}>
        <Typography variant="bold" numberOfLines={1}>
          {debit.description}
        </Typography>
        <Typography variant="small" numberOfLines={1}>
          {entry ? (entry.date <= today ? 'Lançado ' : 'Vence ') + date : status} ·{' '}
          {accountName(debit.accountId, profile.cards)}
        </Typography>
      </View>
      <View style={styles.amount}>
        <Typography variant="amount" fit>
          {money(entry?.amountCents ?? debit.totalCents)}
        </Typography>
        <Typography variant="small">
          {entry
            ? 'Parcela ' + entry.installment + '/' + debit.count
            : 'Total em ' + debit.count + '×'}
        </Typography>
      </View>
      <Icon name="next" size={15} />
    </Tap>
  )
}

export function DebitsScreen() {
  const { colors } = useTheme()
  const { month, profile, open } = useWorkspace()
  const [all, setAll] = useState(false)
  const summary = debitSummary(profile, month)
  const byId = new Map(profile.debits.map((d) => [d.id, d]))
  const empty = all ? !profile.debits.length : !summary.automatic.length
  return (
    <>
      <SectionTitle title="Débitos automáticos" large />
      <IncomeCard summary={summary} />
      <Button title="Novo débito" icon="plus" onPress={() => open({ name: 'debit' })} />
      <View>
        <View style={[styles.tabs, { backgroundColor: colors.soft }]}>
          {[false, true].map((full) => (
            <Tap
              key={String(full)}
              accessibilityState={{ selected: all === full }}
              onPress={() => setAll(full)}
              style={[
                styles.tab,
                full === all && {
                  backgroundColor: colors.surface,
                  borderColor: colors.surfaceEdge,
                },
              ]}
            >
              <Typography fit variant="label">
                {full ? 'Todos os débitos' : monthName(month)}
              </Typography>
            </Tap>
          ))}
        </View>
        {empty ? (
          <View style={styles.empty}>
            <Typography variant="display" center>
              {all ? 'Nenhum débito cadastrado' : 'Sem débitos neste mês'}
            </Typography>
            <Typography variant="caption" center>
              Cadastre uma compra parcelada ou uma cobrança mensal. Cada parcela entra no saldo no
              vencimento.
            </Typography>
          </View>
        ) : all ? (
          profile.debits.map((debit) => <DebitRow key={debit.id} debit={debit} />)
        ) : (
          summary.automatic.map((entry) => {
            const debit = entry.debitId && byId.get(entry.debitId)
            return debit && <DebitRow key={entry.id} debit={debit} entry={entry} />
          })
        )}
      </View>
      {!all && <UpcomingDebits />}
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

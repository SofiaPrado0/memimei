import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Button } from '@/components/Button'
import { ConfirmSheet } from '@/components/ConfirmSheet'
import { ProgressBar } from '@/components/ProgressBar'
import { Sheet } from '@/components/Sheet'
import { Typography } from '@/components/Typography'
import { categories } from '@/domain/categories'
import { displayDate } from '@/domain/dates'
import { accountName, total } from '@/domain/ledger'
import type { Series } from '@/domain/models'
import type { UserAction } from '@/domain/users'
import { useUsers } from '@/state/UsersProvider'
import { useWorkspace } from '@/state/WorkspaceProvider'
import { useTheme } from '@/theme/ThemeProvider'

function changeSeries(series: Series, keep?: number): UserAction {
  if ('amountCents' in series) {
    return keep === undefined
      ? { type: 'removeRecurringIncome', id: series.id }
      : { type: 'saveRecurringIncome', income: { ...series, activeCount: keep } }
  }
  return keep === undefined
    ? { type: 'removeDebit', id: series.id }
    : { type: 'saveDebit', debit: { ...series, activeCount: keep } }
}

export function SeriesDetails({ series }: { series: Series }) {
  const { profile, today, money, open, close } = useWorkspace()
  const { colors } = useTheme()
  const { dispatch } = useUsers()
  const [confirm, setConfirm] = useState<'stop' | 'delete'>()
  const incoming = 'amountCents' in series
  const entries = profile.transactions
    .filter((t) => (incoming ? t.recurringIncomeId : t.debitId) === series.id)
    .sort((a, b) => a.date.localeCompare(b.date))
  const future = entries.filter((t) => t.date > today)
  const posted = entries.length - future.length
  const stopped = series.activeCount < series.count
  const deleteLabel = incoming ? 'Excluir entrada automática' : 'Excluir débito'
  if (confirm) {
    const stop = confirm === 'stop'
    const items = incoming ? 'entradas' : 'parcelas'
    return (
      <ConfirmSheet
        title={stop ? 'Cancelar futuras?' : deleteLabel + '?'}
        message={
          stop
            ? 'O extrato manterá os lançamentos até hoje. Os futuros serão retirados.'
            : 'Todos os lançamentos de “' +
              series.description +
              '” serão excluídos, inclusive os anteriores. Os saldos serão recalculados.'
        }
        action={stop ? 'Cancelar ' + items + ' futuras' : 'Excluir todas as ' + items}
        onCancel={() => setConfirm(undefined)}
        onConfirm={async () => {
          if (await dispatch(changeSeries(series, stop ? posted : undefined))) close()
        }}
      />
    )
  }

  return (
    <Sheet title={incoming ? 'Detalhes da entrada' : 'Detalhes do débito'}>
      <View style={[styles.card, { backgroundColor: colors.soft }]}>
        <Typography variant="heading">{series.description}</Typography>
        <Typography variant="caption">
          {categories[series.categoryId].label} · {accountName(series.accountId, profile.cards)}
          {incoming && series.method && (series.method === 'pix' ? ' · Pix' : ' · Dinheiro')}
        </Typography>
        <View style={styles.row}>
          <Typography variant="bold">{incoming ? 'Valor mensal' : 'Total original'}</Typography>
          <Typography variant="amount">
            {money(incoming ? series.amountCents : series.totalCents)}
          </Typography>
        </View>
        <ProgressBar
          fraction={posted / series.count}
          color={incoming ? colors.green : colors.accent}
        />
        <Typography variant="small">
          {posted} de {series.count} {incoming ? 'recebidas' : 'lançadas'}
          {stopped ? ' · ' + (series.count - series.activeCount) + ' canceladas' : ''}
        </Typography>
        <Typography variant="label">
          {incoming ? 'A receber' : 'A vencer'} · {money(total(future))}
        </Typography>
      </View>
      <Button
        title={incoming ? 'Editar entrada' : 'Editar débito'}
        icon="edit"
        kind="secondary"
        onPress={() =>
          open(incoming ? { name: 'receipt', income: series } : { name: 'debit', debit: series })
        }
      />
      {posted > 0 && future.length > 0 && (
        <Button title="Cancelar futuras" kind="secondary" onPress={() => setConfirm('stop')} />
      )}
      <Button title={deleteLabel} kind="danger" onPress={() => setConfirm('delete')} />
      <View>
        <Typography variant="display">{incoming ? 'Recebimentos' : 'Parcelas'}</Typography>
        {entries.map((t) => (
          <View key={t.id} style={[styles.row, styles.payment, { borderBottomColor: colors.line }]}>
            <View>
              <Typography variant="bold">
                {t.installment}/{series.count} · {displayDate(t.date)}
              </Typography>
              <Typography variant="small" color={t.date <= today ? colors.green : colors.muted}>
                {t.date > today ? 'Agendada' : incoming ? 'Recebida' : 'Lançada'}
              </Typography>
            </View>
            <Typography variant="amount">{money(t.amountCents)}</Typography>
          </View>
        ))}
      </View>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  card: { padding: 16, borderRadius: 18, gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  payment: { paddingVertical: 9, borderBottomWidth: 1 },
})

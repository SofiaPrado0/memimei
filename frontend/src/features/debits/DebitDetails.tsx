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
import type { Debit } from '@/domain/models'
import { useUsers } from '@/state/UsersProvider'
import { useWorkspace } from '@/state/WorkspaceProvider'
import { useTheme } from '@/theme/ThemeProvider'

export function DebitDetails({ debit }: { debit: Debit }) {
  const { profile, today, money, open, close } = useWorkspace()
  const { colors } = useTheme()
  const { dispatch } = useUsers()
  const [confirm, setConfirm] = useState<'stop' | 'delete'>()
  const payments = profile.transactions
    .filter((t) => t.debitId === debit.id)
    .sort((a, b) => a.date.localeCompare(b.date))
  const future = payments.filter((t) => t.date > today)
  const posted = payments.length - future.length
  const stopped = debit.activeCount < debit.count
  if (confirm) {
    const stop = confirm === 'stop'
    return (
      <ConfirmSheet
        title={stop ? 'Cancelar futuras?' : 'Excluir débito?'}
        message={
          stop
            ? 'As parcelas depois de hoje serão retiradas do extrato. Os lançamentos anteriores serão mantidos.'
            : 'Todas as parcelas de “' +
              debit.description +
              '” serão excluídas, inclusive as já lançadas. Os saldos serão recalculados.'
        }
        action={stop ? 'Cancelar parcelas futuras' : 'Excluir todas as parcelas'}
        onCancel={() => setConfirm(undefined)}
        onConfirm={async () => {
          const saved = stop
            ? await dispatch({ type: 'saveDebit', debit: { ...debit, activeCount: posted } })
            : await dispatch({ type: 'removeDebit', id: debit.id })
          if (saved) close()
        }}
      />
    )
  }

  return (
    <Sheet title="Detalhes do débito">
      <View style={[styles.card, { backgroundColor: colors.soft }]}>
        <Typography variant="heading">{debit.description}</Typography>
        <Typography variant="caption">
          {categories[debit.categoryId].label} · {accountName(debit.accountId, profile.cards)}
        </Typography>
        <View style={styles.row}>
          <Typography variant="bold">Total original</Typography>
          <Typography variant="amount">{money(debit.totalCents)}</Typography>
        </View>
        <ProgressBar fraction={posted / debit.count} color={colors.accent} />
        <Typography variant="small">
          {posted} de {debit.count} lançadas
          {stopped ? ' · ' + (debit.count - debit.activeCount) + ' canceladas' : ''}
        </Typography>
        <Typography variant="label">A vencer · {money(total(future))}</Typography>
      </View>
      <Button
        title="Editar débito"
        icon="edit"
        kind="secondary"
        onPress={() => open({ name: 'debit', debit })}
      />
      <View>
        <Typography variant="display">Parcelas</Typography>
        {payments.map((t) => (
          <View key={t.id} style={[styles.row, styles.payment, { borderBottomColor: colors.line }]}>
            <View>
              <Typography variant="bold">
                {t.installment}/{debit.count} · {displayDate(t.date)}
              </Typography>
              <Typography variant="small" color={t.date <= today ? colors.green : colors.muted}>
                {t.date <= today ? 'Lançada' : 'Agendada'}
              </Typography>
            </View>
            <Typography variant="amount">{money(t.amountCents)}</Typography>
          </View>
        ))}
      </View>
      {posted > 0 && future.length > 0 && (
        <Button title="Cancelar futuras" kind="secondary" onPress={() => setConfirm('stop')} />
      )}
      <Button title="Excluir débito" kind="danger" onPress={() => setConfirm('delete')} />
    </Sheet>
  )
}

const styles = StyleSheet.create({
  card: { padding: 16, borderRadius: 18, gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  payment: { paddingVertical: 9, borderBottomWidth: 1 },
})

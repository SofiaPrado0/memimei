import { Button } from '@/components/Button'
import { SectionTitle } from '@/components/SectionTitle'
import { debitSummary } from '@/domain/debits'
import { SeriesList } from '@/features/series/SeriesList'
import { useWorkspace } from '@/state/WorkspaceProvider'
import { IncomeCard } from './IncomeCard'

export function DebitsScreen() {
  const { month, profile, open } = useWorkspace()
  const summary = debitSummary(profile, month)
  return (
    <>
      <SectionTitle title="Débitos automáticos" large />
      <IncomeCard summary={summary} />
      <Button title="Novo débito" icon="plus" onPress={() => open({ name: 'debit' })} />
      <SeriesList kind="expense" entries={summary.automatic} />
    </>
  )
}

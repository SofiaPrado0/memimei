import { BalancesSheet } from '@/features/home/BalancesSheet'
import { CalendarSheet } from '@/features/calendar/CalendarSheet'
import { CardEditorSheet } from '@/features/cards/CardEditorSheet'
import { IncomeSheet } from '@/features/debits/IncomeSheet'
import { SeriesEditor } from '@/features/series/SeriesEditor'
import { SeriesDetails } from '@/features/series/SeriesDetails'
import { ProfilesSheet } from '@/features/profiles/ProfilesSheet'
import { SavingsSheet } from '@/features/savings/SavingsSheet'
import { SettingsSheet } from '@/features/settings/SettingsSheet'
import { TransactionSheet } from '@/features/transactions/TransactionSheet'
import { useWorkspace } from '@/state/WorkspaceProvider'

export function SheetRouter() {
  const { sheet } = useWorkspace()
  if (!sheet) return null
  switch (sheet.name) {
    case 'income':
      return <IncomeSheet />
    case 'debit':
      return <SeriesEditor kind="expense" current={sheet.debit} />
    case 'receipt':
      return <SeriesEditor kind="income" current={sheet.income} />
    case 'seriesDetails':
      return <SeriesDetails series={sheet.series} />
    case 'balances':
      return <BalancesSheet />
    case 'profiles':
      return <ProfilesSheet />
    case 'theme':
      return <SettingsSheet />
    case 'card':
      return <CardEditorSheet card={sheet.card} />
    case 'calendar':
      return <CalendarSheet />
    case 'savings':
      return <SavingsSheet />
    case 'transaction':
      return <TransactionSheet route={sheet} />
  }
}

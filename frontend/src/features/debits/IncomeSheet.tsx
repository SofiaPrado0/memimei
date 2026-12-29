import { useState } from 'react'
import { Button } from '@/components/Button'
import { AmountField, ErrorMessage } from '@/components/Fields'
import { Sheet } from '@/components/Sheet'
import { Typography } from '@/components/Typography'
import { monthLabel } from '@/domain/dates'
import { incomeForMonth } from '@/domain/debits'
import { editableAmount, parseCents } from '@/domain/money'
import { useUsers } from '@/state/UsersProvider'
import { useWorkspace } from '@/state/WorkspaceProvider'

export function IncomeSheet() {
  const { month, profile, close } = useWorkspace()
  const { dispatch, saving } = useUsers()
  const current = incomeForMonth(profile.monthlyIncomes, month)
  const [text, setText] = useState(current === undefined ? '' : editableAmount(current))
  const [error, setError] = useState('')

  async function save(remove = false) {
    const incomeCents = remove ? undefined : parseCents(text)
    if (incomeCents === null) return setError('Informe uma renda entre R$ 0,00 e R$ 9.999.999,99.')
    if (await dispatch({ type: 'setIncome', month, incomeCents })) close()
  }

  return (
    <Sheet title="Renda mensal">
      <AmountField label="Quanto você recebe por mês?" value={text} onChangeText={setText} />
      <Typography variant="bold">A partir de {monthLabel(month).toLowerCase()}</Typography>
      <Typography>
        A renda prevista vale até a próxima alteração. Se você não definir uma renda, usaremos as
        entradas automáticas do mês. O extrato registra cada recebimento na data agendada.
      </Typography>
      <ErrorMessage message={error} />
      <Button title="Salvar renda" onPress={() => save()} disabled={saving} />
      {profile.monthlyIncomes[month] !== undefined && (
        <Button
          title="Remover ajuste deste mês"
          kind="link"
          onPress={() => save(true)}
          disabled={saving}
        />
      )}
    </Sheet>
  )
}

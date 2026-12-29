import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Button } from '@/components/Button'
import { ErrorMessage, Field } from '@/components/Fields'
import { Typography } from '@/components/Typography'
import type { ProfileBackup } from '@/data/profileBackup'
import { connected } from '@/data/userApi'
import { displayDate, localDate, pad } from '@/domain/dates'
import { isNameTaken } from '@/domain/text'
import { Avatar } from '@/features/profiles/Avatar'
import { useUsers } from '@/state/UsersProvider'
import { useTheme } from '@/theme/ThemeProvider'
import { themes } from '@/theme/themes'

interface Props {
  backup: ProfileBackup
  onCancel: () => void
  onFinish: () => void
}

export function BackupReview({ backup, onCancel, onFinish }: Props) {
  const { profile, exportedAt } = backup
  const { users, dispatch, saving } = useUsers()
  const { colors } = useTheme()
  const [name, setName] = useState(profile.name)
  const [confirming, setConfirming] = useState(false)
  const current = users.profiles.find((user) => user.id === profile.id)
  const clean = name.trim().replace(/\s+/g, ' ')
  const taken = isNameTaken(users.profiles, clean, profile.id)
  const date = new Date(exportedAt)
  const time = pad(date.getHours()) + 'h' + pad(date.getMinutes())
  const blocked = !!current && connected
  const destination = connected
    ? 'O perfil e seus dados serão enviados ao servidor.'
    : 'O perfil e seus dados serão salvos neste aparelho.'
  const action = current ? 'Revisar substituição' : 'Importar perfil'

  async function restore() {
    if (blocked || taken || !clean || saving) return
    if (current && !confirming) return setConfirming(true)
    const saved = await dispatch({
      type: 'restoreProfile',
      profile: { ...profile, name: clean },
      replace: !!current,
    })
    if (saved) onFinish()
  }

  return (
    <View style={styles.body}>
      <View style={[styles.card, { backgroundColor: colors.panel, borderColor: colors.line }]}>
        <View style={styles.row}>
          <Avatar profile={profile} size={46} />
          <View style={styles.info}>
            <Typography variant="heading">{profile.name}</Typography>
            <Typography variant="caption">{themes[profile.themeId].title}</Typography>
          </View>
        </View>
        <Typography variant="small">
          Cópia de {displayDate(localDate(date))} às {time}
        </Typography>
        <View style={[styles.counts, { borderTopColor: colors.line }]}>
          <Typography variant="bold">Cartões</Typography>
          <Typography variant="bold">{profile.cards.length}</Typography>
        </View>
        <View style={styles.row}>
          <Typography variant="bold">Lançamentos</Typography>
          <Typography variant="bold">{profile.transactions.length}</Typography>
        </View>
        <View style={styles.row}>
          <Typography variant="bold">Metas</Typography>
          <Typography variant="bold">{Object.keys(profile.plans).length}</Typography>
        </View>
      </View>
      {blocked ? (
        <Typography>
          Este perfil já está no servidor. Você pode restaurar a cópia no modo local.
        </Typography>
      ) : confirming && current ? (
        <Typography color={colors.danger}>
          Substituir os dados de {current.name}? As alterações feitas depois desta cópia serão
          perdidas. Os outros perfis serão mantidos.
        </Typography>
      ) : (
        <>
          <Typography variant="caption">
            {current
              ? 'Este backup pertence ao perfil de ' +
                current.name +
                '. Você poderá revisar a substituição antes de salvar.'
              : destination}
          </Typography>
          <Field label="Nome do perfil" value={name} maxLength={28} onChangeText={setName} />
          <ErrorMessage
            message={
              taken
                ? 'Já existe outro perfil com esse nome. Escolha outro apelido para importar.'
                : ''
            }
          />
        </>
      )}
      {!blocked && (
        <Button
          title={confirming ? 'Substituir dados' : action}
          disabled={saving || !clean || taken}
          onPress={restore}
        />
      )}
      <Button title="Cancelar" kind="link" disabled={saving} onPress={onCancel} />
    </View>
  )
}

const styles = StyleSheet.create({
  body: { gap: 14 },
  card: { borderWidth: 1.5, borderRadius: 20, padding: 16, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  info: { flex: 1 },
  counts: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 3,
  },
})

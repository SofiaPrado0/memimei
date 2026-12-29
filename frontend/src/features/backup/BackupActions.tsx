import { useState } from 'react'
import { Platform, StyleSheet, View } from 'react-native'
import { Button } from '@/components/Button'
import { ErrorMessage } from '@/components/Fields'
import { Typography } from '@/components/Typography'
import { chooseBackup, saveBackup } from '@/data/backupFile'
import { BackupError, createBackup, readBackup, type ProfileBackup } from '@/data/profileBackup'
import type { Profile } from '@/domain/models'
import { useUsers } from '@/state/UsersProvider'
import { useTheme } from '@/theme/ThemeProvider'

interface Props {
  profile?: Profile
  onPreview: (backup: ProfileBackup) => void
}

export function BackupActions({ profile, onPreview }: Props) {
  const { colors } = useTheme()
  const { saving } = useUsers()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function handle(action: 'import' | 'export') {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (action === 'import') {
        const content = await chooseBackup()
        if (content !== null) onPreview(readBackup(content))
      } else if (profile) {
        const { filename, content } = createBackup(profile)
        setNotice(await saveBackup(filename, content))
      }
    } catch (error) {
      const message =
        action === 'import'
          ? 'Não consegui abrir o arquivo. Escolha um JSON do memimei.'
          : 'Não consegui salvar a cópia. Confira o espaço disponível e tente novamente.'
      setError(error instanceof BackupError ? error.message : message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={styles.group}>
      {profile && (
        <>
          <Typography variant="display">Backup de {profile.name}</Typography>
          <Typography variant="caption">
            O JSON inclui apenas este perfil e seus dados financeiros, sem senha.
            {Platform.OS === 'android'
              ? ' Escolha uma pasta segura fora do app, como Documentos.'
              : ' Guarde uma cópia em local seguro antes de desinstalar.'}
          </Typography>
        </>
      )}
      <View style={[styles.actions, !profile && styles.welcome]}>
        {!profile && <Typography variant="caption">Já tem um backup?</Typography>}
        {profile && (
          <Button
            title="Exportar JSON"
            icon="exportFile"
            kind="secondary"
            disabled={busy || saving}
            style={styles.action}
            onPress={() => handle('export')}
          />
        )}
        <Button
          title="Importar JSON"
          icon="importFile"
          kind={profile ? 'secondary' : 'link'}
          disabled={busy || saving}
          style={profile ? styles.action : undefined}
          onPress={() => handle('import')}
        />
      </View>
      {!!notice && (
        <Typography variant="caption" accessibilityLiveRegion="polite" color={colors.green}>
          {notice}
        </Typography>
      )}
      <ErrorMessage message={error} />
    </View>
  )
}

const styles = StyleSheet.create({
  group: { gap: 9 },
  welcome: { alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { flexGrow: 1, flexBasis: 135, paddingHorizontal: 6 },
})

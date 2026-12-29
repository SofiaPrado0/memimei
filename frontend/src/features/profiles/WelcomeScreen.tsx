import { useState } from 'react'
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native'
import { Backdrop } from '@/components/Banner'
import { Button, CircleButton } from '@/components/Button'
import { Field, ErrorMessage } from '@/components/Fields'
import { Frame } from '@/components/Frame'
import { Typography } from '@/components/Typography'
import { connected } from '@/data/userApi'
import { mockLedger } from '@/data/mockLedger'
import type { ProfileBackup } from '@/data/profileBackup'
import { localDate, monthOf } from '@/domain/dates'
import { parseCents } from '@/domain/money'
import { createId, emptyLedger, type Profile, type ThemeId } from '@/domain/models'
import { isNameTaken } from '@/domain/text'
import { BackupActions } from '@/features/backup/BackupActions'
import { BackupReview } from '@/features/backup/BackupReview'
import { useUsers } from '@/state/UsersProvider'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { themeList, themes } from '@/theme/themes'
import { ImportLocal } from './ImportLocal'
import { ThemeTile } from './ThemeTile'

interface Props {
  current?: Profile
  onFinish: () => void
}

export function WelcomeScreen({ current, onFinish }: Props) {
  const { users, dispatch } = useUsers()
  const [name, setName] = useState('')
  const [backup, setBackup] = useState<ProfileBackup>()
  const [income, setIncome] = useState('')
  const [error, setError] = useState('')
  const [themeId, setThemeId] = useState<ThemeId>(current?.themeId ?? 'kitty')
  const { height } = useWindowDimensions()
  const compact = height < 770
  const { colors, art } = themes[themeId]

  async function create(demo = false) {
    const clean = demo ? 'Exemplo' : name.trim().replace(/\s+/g, ' ')
    if (!clean) return setError('Digite seu nome ou apelido.')
    if (isNameTaken(users.profiles, clean))
      return setError('Esse nome já está em uso. Tente outro apelido.')
    const ledger = demo ? mockLedger(localDate()) : emptyLedger()
    if (!demo && income.trim()) {
      const cents = parseCents(income)
      if (cents === null) return setError('Confira o valor da renda mensal.')
      ledger.monthlyIncomes[monthOf(localDate())] = cents
    }
    if (
      !(await dispatch({
        type: 'addProfile',
        profile: { ...ledger, name: clean, themeId, id: createId() },
      }))
    )
      return
    onFinish()
  }

  if (backup)
    return (
      <ThemeProvider id={backup.profile.themeId}>
        <Frame>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView
              contentContainerStyle={[styles.form, { gap: 20 }]}
              keyboardShouldPersistTaps="handled"
            >
              <Typography variant="title">Importar perfil</Typography>
              <BackupReview
                backup={backup}
                onCancel={() => setBackup(undefined)}
                onFinish={onFinish}
              />
            </ScrollView>
          </KeyboardAvoidingView>
        </Frame>
      </ThemeProvider>
    )

  return (
    <ThemeProvider id={themeId}>
      <Frame>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={Platform.OS !== 'web'}
          >
            <View
              style={[
                styles.cover,
                {
                  height: compact ? 100 : Math.min(height * 0.172, 164),
                  backgroundColor: colors.cover,
                  borderColor: colors.outline,
                },
              ]}
            >
              <Backdrop />
              <Image
                source={art.brand}
                style={[styles.brand, { width: compact ? 155 : 191 }]}
                resizeMode="contain"
                accessibilityLabel="memimei"
              />
              {current && (
                <View style={styles.close}>
                  <CircleButton label="Voltar ao meu perfil" icon="close" onPress={onFinish} />
                </View>
              )}
            </View>
            <View style={[styles.form, { gap: compact ? 10 : 16 }]}>
              <View style={styles.prompt}>
                <Typography center variant="title" style={{ fontSize: compact ? 25 : 28 }}>
                  {current ? 'Novo perfil' : 'Como você se chama?'}
                </Typography>
                <BackupActions onPreview={setBackup} />
              </View>
              <Field
                icon="user"
                value={name}
                placeholder="Seu nome ou apelido"
                maxLength={28}
                autoCapitalize="words"
                onChangeText={(value) => {
                  setName(value)
                  setError('')
                }}
              />
              <Field
                label="Renda mensal líquida (opcional)"
                value={income}
                keyboardType="decimal-pad"
                maxLength={14}
                placeholder="R$ 0,00"
                onChangeText={setIncome}
                onSubmitEditing={() => create()}
              />
              <View style={styles.options}>
                <Typography variant="heading">Escolha seu tema</Typography>
                <View style={styles.grid}>
                  {themeList.map((theme) => (
                    <ThemeTile
                      theme={theme}
                      key={theme.id}
                      onPress={() => setThemeId(theme.id)}
                      height={Math.round(Math.min(height * (compact ? 0.092 : 0.105), 100))}
                    />
                  ))}
                </View>
              </View>
              <ErrorMessage message={error} />
              <View style={styles.actions}>
                <Button
                  title={current ? 'Criar perfil' : 'Criar meu perfil'}
                  after="next"
                  onPress={() => create()}
                />
                {connected && <ImportLocal onFinish={onFinish} />}
                {!current && !connected && (
                  <Button kind="link" title="Explorar com exemplos" onPress={() => create(true)} />
                )}
              </View>
              <Typography center variant="small" style={styles.note}>
                {connected
                  ? 'Dados salvos no PostgreSQL.'
                  : 'Modo local. Dados salvos neste aparelho.'}{' '}
                A troca de usuário é livre e sem senha.
              </Typography>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Frame>
    </ThemeProvider>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { flexGrow: 1 },
  cover: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderBottomLeftRadius: 42,
    borderBottomRightRadius: 42,
  },
  close: { position: 'absolute', top: 12, right: 12 },
  brand: { height: 57 },
  form: { flexGrow: 1, paddingVertical: 19, paddingHorizontal: 20, justifyContent: 'center' },
  prompt: { gap: 6 },
  options: { gap: 6 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -4,
    justifyContent: 'space-between',
    rowGap: 4,
  },
  actions: { gap: 10 },
  note: { maxWidth: 314, alignSelf: 'center', lineHeight: 17 },
})
